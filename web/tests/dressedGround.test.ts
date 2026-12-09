import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import { DEFAULT_APPEARANCE, FIGURES } from '../src/game/appearance.ts';
import type { Dressing } from '../src/game/io.ts';
import { withSharedFigures } from '../src/ui/sharedFigures.ts';
import { CELL, SHEET_COLUMNS, StandardArt } from '../src/ui/standardArt.ts';
import { gameFiles } from './helpers.ts';

/**
 * A companion in a figure of their own (a mirror's choice, or Ultima IV's eight in their class) dresses only their own
 * frames: the ground drawn under them while they are drawn is left as it is, not taken for a frame of their figure
 * (Iolo on a black, flashing square).
 */
describe('a dressed figure and the ground under them', () => {
  const tiles = withSharedFigures(lzwDecompress(gameFiles().get('TILES.16')));
  const width = SHEET_COLUMNS * CELL;
  const art = new StandardArt(new Uint32Array(width * 21 * CELL), width, {});
  (art as unknown as { derivedFrom: Uint8Array }).derivedFrom = tiles;
  const cellFor = (tile: number, who: Dressing | null): number =>
    (art as unknown as { cellFor(t: number, w: Dressing | null): number }).cellFor(tile, who);
  const ranger = FIGURES.findIndex((f) => f.name === 'Ranger');
  const who: Dressing = { look: { ...DEFAULT_APPEARANCE, figure: ranger }, lady: false };

  it('draws the ground under them as the ground', () => {
    for (const ground of [0x05, 0x06, 0x44, 0x4b]) expect(cellFor(ground, who), ground.toString(16)).toBe(cellFor(ground, null));
  });

  it('still draws their own frames in their figure', () => {
    for (let f = 0; f < 4; f++) expect(cellFor(0x148 + f, who)).not.toBe(cellFor(0x148 + f, null));
  });
});
