import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { READS_ART_ROWS, SHADER_NAMES } from '../src/shaders/index.ts';
import type { FontChoice } from '../src/game/settings.ts';
import { Screen } from '../src/ui/screen.ts';

/**
 * The lettering under the shaders that read the picture a row of the art at a time (Hyllian CRT, Sameboy LCD), the
 * owner's, 2026-12-25: SixtyFour solid, each of its pixels on one of the art's, or it is a blur; what can stand on none
 * of them - the reading fonts, the runes, the story's words at their own size - over the shader. Under the rest, and
 * with none, as ever.
 */

/** One text drawn: where its pen stood, and in what font. */
interface Set {
  text: string;
  font: string;
  x: number;
  y: number;
}

/** A 2D context that keeps what is written on it; every letter 1 em wide, a capital 7/8 of one high. */
function paper() {
  const drawn: Set[] = [];
  const strokes: string[] = [];
  let at = [0, 0];
  const kept: number[][] = [];
  const ctx = {
    font: '',
    fillStyle: '',
    globalAlpha: 1,
    cleared: 0,
    save: () => void kept.push(at),
    restore: () => void (at = kept.pop() ?? [0, 0]),
    translate: (x: number, y: number) => void (at = [at[0] + x, at[1] + y]),
    scale: () => undefined,
    setTransform: () => void (at = [0, 0]),
    drawImage: () => undefined,
    putImageData: () => undefined,
    fillRect: () => undefined,
    clearRect: () => void ctx.cleared++,
    measureText: (t: string) => ({ width: t.length * parseFloat(/([\d.]+)px/.exec(ctx.font)![1]) }),
    fillText: (text: string, x: number, y: number) => void drawn.push({ text, font: ctx.font, x: at[0] + x, y: at[1] + y }),
    strokeText: (t: string) => void strokes.push(t),
  };
  return { ctx, drawn, strokes };
}

/** The screen bare of its page, 1280 by 800 (a letter's cell 32, a pixel of the art 4), with an A at column 2, row 3. */
function bare(font: FontChoice, { rune = false, story = true } = {}) {
  const page = paper();
  const over = paper();
  const layer = { on: false, begin: () => ((layer.on = true), over.ctx), hide: () => void (layer.on = false) };
  const screen = Object.create(Screen.prototype) as Screen;
  const letter = { x: 16, y: 24, face: rune ? 'runes' : 'mono', text: 'A', colour: 0xffffff, alpha: 1, k: 0 };
  const em = { advance: 1, cap: 7 / 8 };
  Object.assign(screen, {
    wanted: [1280, 800],
    canvas: { width: 1280, height: 800 },
    ctx: page.ctx,
    base: { ...paper().ctx, canvas: { width: 1280, height: 800 } },
    over: layer,
    letterFonts: true,
    font,
    harp: null,
    metrics: new Map(['U5 Letters', 'U5 Letters Solid', 'U5 Runes', 'U5 Legible', 'U5 Dyslexic'].map((f) => [f, em])),
    fb: {
      dirty: false,
      lettersShown: () => [letter],
      revealing: [],
      marksShown: () => [{ column: 0, row: 0, colour: 0xffffff, face: 'mono', text: 'm' }],
      words: [story ? [{ run: { text: 'word', x: 10, y: 20, size: 40, face: 'body', colour: 0xffffff }, alpha: 1 }] : [], [], []],
    },
  });
  const show = (): void => (screen as unknown as { show(): void }).show();
  return { screen, page, over, layer, show };
}

describe('the shaders that read a row of the art at a time', () => {
  it('are Hyllian CRT and Sameboy LCD', () => {
    expect(SHADER_NAMES.filter((n) => READS_ART_ROWS.has(n))).toEqual(['Hyllian CRT', 'Sameboy LCD']);
  });
});

describe('SixtyFour', () => {
  let s: ReturnType<typeof bare>;
  beforeEach(() => void (s = bare('sixtyfour')));

  it('is set as ever with no such shader: thickened, within its cell', () => {
    s.show();
    const a = s.page.drawn.find((d) => d.text === 'A')!;
    expect(a.font).toContain('"U5 Letters"');
    expect(parseFloat(a.font)).toBeLessThan(32);
    expect(s.page.strokes).toContain('A');
    expect(s.layer.on).toBe(false);
  });

  it("is set solid under one, each of its eight by eight pixels on one of the art's", () => {
    s.screen.setArtRows(true);
    s.show();
    const [a, m] = ['A', 'm'].map((t) => s.page.drawn.find((d) => d.text === t)!);
    expect(a).toEqual({ text: 'A', font: '32px "U5 Letters Solid"', x: 2 * 32, y: 3 * 32 + 7 * 4 });
    expect(m).toEqual({ text: 'm', font: '32px "U5 Letters Solid"', x: 0, y: 7 * 4 }); // a mark on the frame too
    expect(s.page.strokes).toEqual([]);
  });

  it("has the story's words over the shader, at their own size, and no canvas laid there without any", () => {
    s.screen.setArtRows(true);
    s.show();
    expect(s.over.drawn.map((d) => d.text)).toEqual(['word']);
    expect(s.page.drawn.map((d) => d.text)).toEqual(['A', 'm']);
    const none = bare('sixtyfour', { story: false });
    none.screen.setArtRows(true);
    none.show();
    expect(none.layer.on).toBe(false);
  });

  it('goes over the shader as it is until its solid file has come', () => {
    (s.screen as unknown as { metrics: Map<string, unknown> }).metrics.delete('U5 Letters Solid');
    s.screen.setArtRows(true);
    s.show();
    expect(s.over.drawn.map((d) => d.text)).toEqual(['A', 'm', 'word']);
    expect(s.over.drawn[0].font).toContain('"U5 Letters"');
  });

  it('is as it was once the shader is gone, and the screen asked to draw again at each change', () => {
    const fb = (s.screen as unknown as { fb: { dirty: boolean } }).fb;
    s.screen.setArtRows(true);
    expect(fb.dirty).toBe(true);
    fb.dirty = false;
    s.screen.setArtRows(true);
    expect(fb.dirty).toBe(false);
    s.screen.setArtRows(false);
    expect(fb.dirty).toBe(true);
    s.show();
    expect(s.page.drawn.find((d) => d.text === 'A')!.font).toContain('"U5 Letters"');
  });
});

describe('the reading fonts', () => {
  for (const [font, family] of [
    ['legible', 'U5 Legible'],
    ['dyslexic', 'U5 Dyslexic'],
  ] as const) {
    it(`${font}: over the shader, story and all, set just as without it`, () => {
      const s = bare(font);
      s.show();
      const plain = s.page.drawn.splice(0);
      expect(plain.map((d) => d.text)).toEqual(['A', 'm', 'word']);
      expect(plain[0].font).toContain(family);
      expect(s.layer.on).toBe(false);
      s.screen.setArtRows(true);
      s.show();
      expect(s.over.drawn).toEqual(plain);
      expect(s.page.drawn).toEqual([]);
      expect(s.layer.on).toBe(true);
      s.screen.setArtRows(false);
      s.show();
      expect(s.layer.on).toBe(false);
      expect(s.page.drawn).toEqual(plain);
    });
  }
});

describe('the runes', () => {
  it('go over the shader, the letters by them staying under it', () => {
    const s = bare('sixtyfour', { rune: true, story: false });
    s.screen.setArtRows(true);
    s.show();
    expect(s.over.drawn.map((d) => [d.text, d.font.includes('U5 Runes')])).toEqual([['A', true]]);
    expect(s.page.drawn.map((d) => d.text)).toEqual(['m']);
    s.screen.setArtRows(false);
    s.show();
    expect(s.layer.on).toBe(false);
  });
});

/** The font file itself: a letter 1 em wide on a grid of 8, so that a size of 8 art pixels lays pixel on pixel. */
describe('Sixtyfour-Solid.ttf', () => {
  const b = readFileSync(join(import.meta.dirname, '../public/fonts/Sixtyfour-Solid.ttf'));
  const table = (tag: string): number | null => {
    for (let i = 0; i < b.readUInt16BE(4); i++)
      if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === tag) return b.readUInt32BE(20 + i * 16);
    return null;
  };

  it('has every letter one em wide', () => {
    const em = b.readUInt16BE(table('head')! + 18);
    const wide = b.readUInt16BE(table('hhea')! + 34);
    const widths = new Set<number>();
    for (let i = 0; i < wide; i++) widths.add(b.readUInt16BE(table('hmtx')! + i * 4));
    widths.delete(0);
    expect([...widths]).toEqual([em]);
  });

  it('is fixed, with nothing left to vary', () => {
    expect(table('fvar')).toBeNull();
  });
});
