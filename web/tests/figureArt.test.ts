import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import { FIGURES } from '../src/game/appearance.ts';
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
      ['Fighter', false, null],
      ['Mage', true, null],
      ['Bard', false, null],
      ['Jester', false, null],
      ['Shepherd', true, null],
      ['Druid', false, 'druid'],
      ['Tinker', true, 'tinker'],
      ['Paladin', false, 'paladin'],
      ['Ranger', false, 'ranger'],
      ['Robes', true, 'robes'],
      ['Knight', false, null],
    ]);
    expect(FIGURES.map((f) => f.name)).toEqual(FIGURE_LIST.map((f) => f.name));
  });

  it('makes every shared figure, four frames each, masked where drawn and clear where not', () => {
    expect([...art.keys()].sort()).toEqual(['druid', 'paladin', 'ranger', 'robes', 'tinker']);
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
      ['paladin', 'Knight', false],
      ['ranger', 'Knight', true],
    ];
    for (const [key, name, turned] of from)
      for (let k = 0; k < 4; k++) {
        const [a, b] = [art.get(key)![k].px, indices(tiles, base(name) + k)];
        for (let x = 5; x <= 10; x++) expect(px(a, turned ? 15 - x : x, 2), `${key} ${k} ${x}`).toBe(px(b, x, 2));
        expect(a, `${key} ${k}`).not.toEqual(b);
      }
  });

  it('gives the paladin a plain flat-topped shield as the trim, and the ranger a bow and no trim', () => {
    for (let k = 0; k < 4; k++) {
      const p = art.get('paladin')![k];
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
