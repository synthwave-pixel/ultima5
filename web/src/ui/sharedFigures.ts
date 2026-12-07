/**
 * sharedFigures.ts
 *
 * Ultima V's side of the figures the games share (game/figures.ts): each one with art of its own made from the
 * player's own tiles (figureArt.ts) and put in tiles after Ultima V's 512, four frames each, packed as TILES.16 packs
 * them - so every set that draws from the tiles draws, labels (avatarRegions.ts addMask) and dresses them as it does
 * Ultima V's own figures, and the mirror offers them (appearance.ts placeFigures).
 */

import { FIGURES, placeFigures } from '../game/appearance.ts';
import { addMask } from './avatarRegions.ts';
import { figureArt } from './figureArt.ts';

/** The first tile of the shared figures: the one after Ultima V's 512. */
export const SHARED_FIGURES_AT = 0x200;

/** A tile's bytes in TILES.16: sixteen rows of sixteen colours, two to a byte. */
const TILE_BYTES = 128;

/**
 * `tiles` (Ultima V's TILES.16, unpacked) with the shared figures after its 512 tiles, their masks given and their
 * places told (placeFigures) - the same places every time, so a second reading changes nothing.
 */
export function withSharedFigures(tiles: Uint8Array): Uint8Array {
  const made = figureArt(tiles);
  const out = new Uint8Array((SHARED_FIGURES_AT + made.size * 4) * TILE_BYTES);
  out.set(tiles.subarray(0, Math.min(tiles.length, SHARED_FIGURES_AT * TILE_BYTES)));
  const bases: Record<string, number> = {};
  let t = SHARED_FIGURES_AT;
  for (const f of FIGURES) {
    const frames = f.art ? made.get(f.art) : undefined;
    if (!frames) continue;
    bases[f.name] = t;
    addMask(
      t,
      frames.map((fr) => fr.mask),
    );
    for (const { px } of frames) {
      for (let i = 0; i < 256; i += 2) out[t * TILE_BYTES + (i >> 1)] = (px[i] << 4) | px[i + 1];
      t++;
    }
  }
  placeFigures(bases);
  return out;
}
