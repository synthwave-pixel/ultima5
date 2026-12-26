import { describe, expect, it } from 'vitest';
import { GLYPH_SIZE } from '../src/data/font.ts';
import type { Tiles } from '../src/game/settings.ts';
import { EGA_RGBA, Framebuffer, HI, HI_WIDTH } from '../src/ui/framebuffer.ts';
import { APPLE_GREEN, APPLE_PALETTE, APPLE_WHITE, C64_PALETTE, SKIN_SPECS } from '../src/ui/skins.ts';

/**
 * Ultima V's machine looks letter in their own machine's colours, as Ultima IV's period looks do (Skin.text; the
 * Ultima IV port's, 2026-12-15): the text, the moons, the menus and a fight's marks, which were the EGA's white and
 * greys whatever the look - white on the //e's green monitor, white beside the CGA's four. PC EGA and Remastered have no
 * skin and keep the EGA's; the Sharp looks keep it too, Ultima IV having no Sharp look to follow.
 */

/** RGBA in memory order as 0xRRGGBB. */
const rgb = (v: number): number => ((v & 0xff) << 16) | (v & 0xff00) | ((v >>> 16) & 0xff);
/** A monitor's half tint, as its frame's dark line is drawn (skins.ts monoSkin). */
const half = (t: number): number => (((t >> 17) & 0x7f) << 16) | (((t >> 9) & 0x7f) << 8) | ((t >> 1) & 0x7f);

/** The CGA's palette 1 at low intensity: black, cyan, magenta, light grey. */
const CGA_FOUR = [0x000000, 0x00aaaa, 0xaa00aa, 0xaaaaaa];

/** Each lettered look: the colours its machine could show, and its white. */
const MACHINES: Partial<Record<Tiles, { palette: readonly number[]; white: number }>> = {
  'pc-cga': { palette: CGA_FOUR, white: 0xaaaaaa },
  apple2: { palette: APPLE_PALETTE, white: 0xffffff },
  apple2e: { palette: [0, APPLE_GREEN, half(APPLE_GREEN)], white: APPLE_GREEN },
  apple2c: { palette: [0, APPLE_WHITE, half(APPLE_WHITE)], white: APPLE_WHITE },
  c64: { palette: C64_PALETTE, white: 0xffffff },
};

const textOf = (t: Tiles): Uint32Array => {
  const text = SKIN_SPECS[t]?.colours.text;
  if (!text) throw new Error(`${t} has no lettering`);
  return text;
};

describe("a machine look's lettering", () => {
  it('is given for the Apple, the //e and //c, the CGA and the C64; the Sharp looks keep the EGA’s, as do the looks with no skin', () => {
    const lettered = (Object.keys(SKIN_SPECS) as Tiles[]).filter((t) => SKIN_SPECS[t]?.colours.text).sort();
    expect(lettered).toEqual(Object.keys(MACHINES).sort());
    expect(SKIN_SPECS['pc-ega']).toBeUndefined();
    expect(SKIN_SPECS['modern-pc']).toBeUndefined();
  });

  it("is in the machine's own colours: its white for white, black for black, nothing it could not show", () => {
    for (const [t, m] of Object.entries(MACHINES) as [Tiles, { palette: readonly number[]; white: number }][]) {
      const text = textOf(t);
      expect(text.length, t).toBe(16);
      expect(rgb(text[15]), t).toBe(m.white);
      expect(rgb(text[0]), t).toBe(0);
      for (let k = 0; k < 16; k++) if (k !== 7 && k !== 8) expect(m.palette, `${t}: EGA colour ${k}`).toContain(rgb(text[k]));
    }
  });

  it('greys a greyed line (a disabled one, a note) in every look: a grey, or the monitor’s tint, well darker than its white', () => {
    const level = (c: number): number => Math.max((c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff);
    const grey = (c: number): boolean => ((c >> 16) & 0xff) === ((c >> 8) & 0xff) && ((c >> 8) & 0xff) === (c & 0xff);
    for (const [t, m] of Object.entries(MACHINES) as [Tiles, { white: number }][]) {
      const text = textOf(t);
      for (const k of [7, 8]) {
        const c = rgb(text[k]);
        const mono = t === 'apple2e' || t === 'apple2c';
        expect(mono ? c === half(m.white) : grey(c), `${t}: ${k} is ${c.toString(16)}`).toBe(true);
        expect(level(c), `${t}: ${k}`).toBeLessThanOrEqual(level(m.white) * (k === 8 ? 0.6 : 0.8));
      }
    }
  });

  it('keeps a greyed line apart from a lit one, and from the black it is on', () => {
    for (const t of Object.keys(MACHINES) as Tiles[]) {
      const text = textOf(t);
      for (const grey of [7, 8]) {
        expect(text[grey], `${t}: ${grey}`).not.toBe(text[15]);
        expect(text[grey], `${t}: ${grey}`).not.toBe(text[0]);
      }
    }
  });

  it('on the monochrome monitors is the tint, a greyed line at half the tint (the frame’s dark line)', () => {
    for (const [t, tint] of [
      ['apple2e', APPLE_GREEN],
      ['apple2c', APPLE_WHITE],
    ] as const) {
      const text = textOf(t);
      for (let k = 1; k < 16; k++) expect(rgb(text[k]), `${t}: ${k}`).toBe(k === 7 || k === 8 ? half(tint) : tint);
    }
  });
});

/** A framebuffer of solid fonts: every glyph's every pixel ink. */
function solid(): Framebuffer {
  const rows = new Uint8Array(128 * 8).fill(0xff);
  return new Framebuffer(new Uint8Array(512 * 128), [{ rows }, { rows }]);
}

/** The colour page's pixel at the middle of text cell (column, row). */
const cellPixel = (fb: Framebuffer, column: number, row: number): number =>
  fb.hi[0][(row * GLYPH_SIZE * HI + 4 * HI) * HI_WIDTH + column * GLYPH_SIZE * HI + 4 * HI];

describe('the framebuffer’s lettering ink', () => {
  const ink = Uint32Array.from({ length: 16 }, (_, k) => (0xff000000 | (k * 0x0a0b0c)) >>> 0);

  it('draws a glyph in the EGA’s colours with none, and through it when given', () => {
    const fb = solid();
    fb.glyph(0, 0x41, 3, 4, 15, 0);
    expect(cellPixel(fb, 3, 4)).toBe(EGA_RGBA[15]);
    fb.textInk = ink;
    fb.glyph(0, 0x41, 5, 4, 15, 0);
    fb.glyph(0, 0x41, 6, 4, 7, 0);
    expect(cellPixel(fb, 5, 4)).toBe(ink[15]);
    expect(cellPixel(fb, 6, 4)).toBe(ink[7]);
  });

  it('keeps the EGA page’s numbers, which the frame and the prompts are read from', () => {
    const fb = solid();
    fb.textInk = ink;
    fb.glyph(0, 0x41, 3, 4, 15, 1);
    expect(fb.pages[0][4 * GLYPH_SIZE * 320 + 3 * GLYPH_SIZE]).toBe(15);
  });

  it('draws a glyph’s ground through it too (a menu’s bar, lit behind dark letters)', () => {
    const empty = new Framebuffer(new Uint8Array(512 * 128), [{ rows: new Uint8Array(128 * 8) }, { rows: new Uint8Array(128 * 8) }]);
    empty.textInk = ink;
    empty.glyph(0, 0x20, 2, 2, 0, 15);
    expect(cellPixel(empty, 2, 2)).toBe(ink[15]);
  });

  it("colours a letter set in a face, and a mark set as one, through it (the port's own state colours by their EGA stand-in)", () => {
    const fb = solid();
    fb.textInk = ink;
    fb.letterOf = (font, code) => (font === 0 && code >= 0x41 && code <= 0x5a ? { face: 'mono', text: String.fromCharCode(code) } : null);
    fb.glyph(0, 0x42, 7, 8, 15, 0);
    fb.glyph(0, 0x43, 8, 8, 0x10 | 13, 0); // lavender: bright magenta on the EGA page
    const letters = fb.letters[0];
    const colourAt = (column: number, row: number): number | undefined =>
      [...letters.values()].find((l) => l.x === column * GLYPH_SIZE && l.y === row * GLYPH_SIZE)?.colour;
    expect(colourAt(7, 8)).toBe(rgb(ink[15]));
    expect(colourAt(8, 8)).toBe(rgb(ink[13]));
    fb.chrome = true;
    fb.markShown = () => true;
    fb.marks.set('m', { column: 1, row: 1, code: 0x44, colour: 15 });
    expect(fb.marksShown()[0].colour).toBe(rgb(ink[15]));
  });
});
