import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import { FIGURES } from '../src/game/appearance.ts';
import { FIGURE_LIST } from '../src/game/figures.ts';
import { FIGURE_SHEET, FIGURE_SHEET_FILE, figureArt, figureSheetFrom } from '../src/ui/figureArt.ts';
import { indices } from '../src/ui/originals.ts';
import { decodePng } from '../tools/png.ts';
import { gameFiles } from './helpers.ts';

/**
 * The figures both games share (game/figures.ts, ui/figureArt.ts): one list, grown only at its end; their art made at
 * load from Ultima V's figures where it starts from them, the shared sheet holding only the port's own drawing.
 */
const tiles = lzwDecompress(gameFiles().get('TILES.16'));
const png = decodePng(new Uint8Array(readFileSync(new URL(`../public/graphics/${FIGURE_SHEET_FILE}`, import.meta.url))));
const sheet = figureSheetFrom(png.data, png.width);
const art = figureArt(tiles, sheet);
const base = (name: string): number => FIGURES.find((f) => f.name === name)!.base!;
const px = (t: Uint8Array, x: number, y: number): number => t[y * 16 + x];
const EGA = '.bgcrmnlpBGCRMyw';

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
      ['Gown', true, 'gown'],
      ['Dress', true, 'dress'],
      ['Knight', false, null],
    ]);
    expect(FIGURES.map((f) => f.name)).toEqual(FIGURE_LIST.map((f) => f.name));
  });

  it('makes every shared figure, four frames each, masked where drawn and clear where not', () => {
    expect([...art.keys()].sort()).toEqual(['dress', 'druid', 'gown', 'paladin', 'ranger', 'tinker']);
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

  it('makes those from Ultima V’s figures without the sheet, and the sheet’s only with it', () => {
    expect([...figureArt(tiles, null).keys()].sort()).toEqual(['druid', 'paladin', 'ranger', 'tinker']);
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

  it('gives the dress the townsman’s head, its hair darkened, made at load: the sheet has none of it', () => {
    const drawn = sheet.get('dress')!;
    for (let k = 0; k < 4; k++) {
      const [made, head] = [art.get('dress')![k].px, indices(tiles, base('Shepherd') + (k & 1))];
      for (let y = 0; y <= 4; y++)
        for (let x = 6; x <= 10; x++) {
          const h = px(head, x, y);
          if (h === 0) continue;
          expect(px(drawn[k], x, y), `sheet ${k} (${x},${y})`).toBe(0);
          expect(EGA[px(made, x, y)], `${k} (${x},${y})`).toBe('yr'.includes(EGA[h]) ? 'p' : EGA[h]);
        }
    }
  });

  it('ships in the sheet only drawing of its own: no frame much like any of Ultima V’s tiles', () => {
    expect(FIGURE_SHEET).toEqual(['gown', 'dress']);
    expect(png.height).toBe(16);
    for (const [key, frames] of sheet)
      frames.forEach((f, k) => {
        const drawn = f.filter((v) => v).length;
        for (let t = 0; t < 0x200; t++) {
          const b = indices(tiles, t);
          // Pixels alike, of the more either draws: a tile all one colour is not like a figure for sharing its colour.
          const same = [...f.keys()].filter((i) => f[i] && f[i] === b[i]).length;
          const most = Math.max(drawn, b.filter((v) => v).length);
          expect(same / most, `${key} ${k} against tile ${t.toString(16)}`).toBeLessThan(0.4);
        }
      });
  });
});
