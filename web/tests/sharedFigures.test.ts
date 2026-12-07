import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import { FIGURES, figureBase, figureFrame, offeredFigures, TRADE_FIGURE } from '../src/game/appearance.ts';
import { labels } from '../src/ui/avatarRegions.ts';
import { figureArt } from '../src/ui/figureArt.ts';
import { indices } from '../src/ui/originals.ts';
import { SHARED_FIGURES_AT, withSharedFigures } from '../src/ui/sharedFigures.ts';
import { gameFiles } from './helpers.ts';

/**
 * Ultima V's side of the shared figures (ui/sharedFigures.ts): each made from the player's own tiles (figureArt.ts),
 * put in tiles of its own after Ultima V's 512, so every set draws, labels and dresses it as it does Ultima V's own.
 */
describe('the shared figures in Ultima V', () => {
  const plain = lzwDecompress(gameFiles().get('TILES.16'));
  const tiles = withSharedFigures(plain);
  const made = figureArt(plain);

  it('keeps Ultima V’s own 512 tiles as they were, the shared figures after them', () => {
    expect(SHARED_FIGURES_AT).toBe(0x200);
    expect(tiles.subarray(0, 0x200 * 128)).toEqual(plain.subarray(0, 0x200 * 128));
    expect(tiles.length).toBe((0x200 + made.size * 4) * 128);
  });

  it('offers every figure of the list, each where its frames are, masked as made', () => {
    expect(offeredFigures()).toEqual(FIGURES.map((_, k) => k));
    let t = SHARED_FIGURES_AT;
    for (const [k, f] of FIGURES.entries()) {
      if (!f.art) continue;
      expect(figureBase(k), f.name).toBe(t);
      made.get(f.art)!.forEach(({ px, mask }, frame) => {
        expect(indices(tiles, t + frame), `${f.name} ${frame}`).toEqual(px);
        const regions = labels(tiles, t, frame);
        regions.forEach((r, i) => expect(r, `${f.name} ${frame} at ${i}`).toBe(px[i] ? mask[i >> 4][i & 15].replace(' ', '.') : '.'));
      });
      t += 4;
    }
  });

  it('places them once, however often the tiles are read', () => {
    const before = FIGURES.map((f) => f.base);
    withSharedFigures(plain);
    expect(FIGURES.map((f) => f.base)).toEqual(before);
  });
});

describe('a companion drawn by the figure they chose', () => {
  const mage = FIGURES.findIndex((f) => f.name === 'Mage');
  const robes = FIGURES.findIndex((f) => f.name === 'Robes');

  it('draws their trade’s frame where they keep their trade’s figure', () => {
    for (const tile of [0x148, 0x149, 0x14b, 0x140, 0x146]) expect(figureFrame(tile, TRADE_FIGURE)).toBe(tile);
  });

  it('draws the chosen figure in the same step of the walk', () => {
    expect(figureFrame(0x148, mage)).toBe(0x140);
    expect(figureFrame(0x14a, mage)).toBe(0x142);
    expect(figureFrame(0x14b, robes)).toBe(figureBase(robes) + 3);
  });

  it('draws their trade’s where the figure chosen is not one this game has', () => {
    expect(figureFrame(0x149, 99)).toBe(0x149);
  });
});
