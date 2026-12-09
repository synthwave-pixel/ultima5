import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import { FIGURES, HAIR_STEP } from '../src/game/appearance.ts';
import { FIGURE_LIST } from '../src/game/figures.ts';
import { figureArt } from '../src/ui/figureArt.ts';
import { indices } from '../src/ui/originals.ts';
import { gameFiles } from './helpers.ts';

/**
 * The figures both games share (game/figures.ts, ui/figureArt.ts): one list, grown only at its end; their art made at
 * load from Ultima V's figures where it starts from them, the shared sheet holding only the port's own drawing.
 */
const tiles = lzwDecompress(gameFiles().get('TILES.16'));
const art = figureArt(tiles);
const base = (name: string): number => FIGURES.find((f) => f.name === name)!.base!;
const px = (t: Uint8Array, x: number, y: number): number => t[y * 16 + x];

describe('the shared figures', () => {
  it('lists every figure in one order for good - a look is saved by its place - with whether its hair shows', () => {
    expect(FIGURE_LIST.map((f) => [f.name, f.hairShows, f.art])).toEqual([
      ['Paladin', false, null],
      ['Mage', true, null],
      ['Bard', false, null],
      ['Jester', false, null],
      ['Shepherd', true, null],
      ['Druid', false, 'druid'],
      ['Tinker', true, 'tinker'],
      ['Knight', false, 'knight'],
      ['Ranger', false, 'ranger'],
      ['Robes', true, 'robes'],
      ['Fighter', false, null],
    ]);
    expect(FIGURES.map((f) => f.name)).toEqual(FIGURE_LIST.map((f) => f.name));
  });

  it('makes every shared figure, four frames each, masked where drawn and clear where not', () => {
    expect([...art.keys()].sort()).toEqual(['druid', 'knight', 'ranger', 'robes', 'tinker']);
    for (const [key, frames] of art) {
      expect(frames, key).toHaveLength(4);
      frames.forEach(({ px, mask }, k) => {
        expect(px, `${key} ${k}`).toHaveLength(256);
        expect(mask.map((r) => r.length)).toEqual(Array(16).fill(16));
        const all = mask.join('');
        for (const g of 'sm') expect(all, `${key} ${k} ${g}`).toContain(g);
        px.forEach((v, i) => expect(all[i] === ' ', `${key} ${k} at ${i}`).toBe(v === 0));
        expect(
          [...all].every((c) => ' .shmtgbj'.includes(c)),
          `${key} ${k}`,
        ).toBe(true);
      });
    }
  });

  it('keeps the head and stride of the figure each is made from (the ranger turned about)', () => {
    const from: [string, string, boolean][] = [
      ['druid', 'Bard', false],
      ['tinker', 'Shepherd', false],
      ['knight', 'Fighter', false],
      ['ranger', 'Fighter', true],
    ];
    for (const [key, name, turned] of from)
      for (let k = 0; k < 4; k++) {
        const [a, b] = [art.get(key)![k].px, indices(tiles, base(name) + k)];
        for (let x = 5; x <= 10; x++) expect(px(a, turned ? 15 - x : x, 2), `${key} ${k} ${x}`).toBe(px(b, x, 2));
        expect(a, `${key} ${k}`).not.toEqual(b);
      }
  });

  it("gives the druid a hood dyed as the bard's hat is, a staff rising and falling, its snake in the trim", () => {
    const frames = art.get('druid')!;
    const staffTop = frames.map((f) => Array.from({ length: 16 }, (_, y) => f.px[y * 16 + 14]).findIndex((c) => c !== 0));
    expect(staffTop).toEqual([2, 3, 2, 1]);
    for (const [k, f] of frames.entries()) {
      const mask = f.mask.join('');
      const at = (x: number, y: number): [number, string] => [f.px[y * 16 + x], mask[y * 16 + x]];
      // The hood: the bard's hat's place, labelled as a hat, green as drawn.
      const hood = [...mask].flatMap((c, i) => (c === 'g' ? [i] : []));
      expect(hood.length, `${k}`).toBeGreaterThan(0);
      for (const i of hood) expect([2, 10]).toContain(f.px[i]);
      // The snake's head: green in the trim, its tongue red and as it is.
      const top = staffTop[k];
      expect(at(14, top), `${k}`).toEqual([10, 't']);
      expect(at(15, top + 1), `${k}`).toEqual([12, '.']);
      // No trim at the waist: only the hem and the snake.
      for (const [i, c] of [...mask].entries()) if (c === 't' && i >> 4 < 13) expect(i & 15, `${k} ${i}`).toBeGreaterThanOrEqual(13);
    }
    expect(HAIR_STEP[2]).toBe(2);
    expect(HAIR_STEP[10]).toBe(1);
  });

  it('gives the knight a plain flat-topped shield as the trim, and the ranger a bow and no trim', () => {
    for (let k = 0; k < 4; k++) {
      const p = art.get('knight')![k];
      const trim = [...p.mask.join('')].flatMap((c, i) => (c === 't' ? [i] : []));
      expect(Math.min(...trim.map((i) => i >> 4)), `${k}`).toBe(4);
      for (const i of trim) expect([7, 8, 15]).toContain(p.px[i]);
      expect(art.get('ranger')![k].mask.join(''), `${k}`).not.toContain('t');
    }
  });

  it('swings the tinker’s hammer through his walk, its head white', () => {
    const heads = art.get('tinker')!.map(({ px }) => [...new Set([...px.keys()].filter((i) => px[i] === 15).map((i) => i >> 4))]);
    expect(heads).toEqual([[5], [9], [13], [6]]);
  });

  it('makes the robes from the mage: no staff, hat or beard, the hair to the shoulders, the arms at the sides', () => {
    for (let k = 0; k < 4; k++) {
      const { px: a, mask } = art.get('robes')![k];
      const mage = indices(tiles, base('Mage') + k);
      // Below the hands, the mage's robe and stride as drawn, his staff beside them gone.
      for (let y = 11; y <= 15; y++)
        for (let x = 0; x < 16; x++) expect(px(a, x, y), `${k} (${x},${y})`).toBe(x >= 13 ? 0 : px(mage, x, y));
      // Nothing above the brow but the hair; nothing beside the body to the hands; no beard.
      for (let y = 0; y <= 1; y++) for (let x = 0; x < 16; x++) expect(px(a, x, y), `${k} (${x},${y})`).toBe(0);
      for (let y = 2; y <= 10; y++) for (const x of [0, 1, 2, 3, 12, 13, 14, 15]) expect(px(a, x, y), `${k} (${x},${y})`).toBe(0);
      expect(mask.join(''), `${k}`).not.toContain('b');
      expect(mask.slice(2, 6).join(''), `${k}`).toContain('h');
    }
  });

  it('ships no art of its own: every shared figure is made at load from the player’s Ultima V', () => {
    expect(existsSync(new URL('../public/graphics/figures.png', import.meta.url))).toBe(false);
    expect([...art.keys()].sort()).toEqual(FIGURE_LIST.flatMap((f) => (f.art ? [f.art] : [])).sort());
  });
});
