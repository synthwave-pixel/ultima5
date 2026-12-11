import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import type { Place } from '../src/game/io.ts';
import { HI_WIDTH } from '../src/ui/framebuffer.ts';
import { CRUST } from '../src/ui/lavaEdges.ts';
import { CELL, type Manifest, StandardArt } from '../src/ui/standardArt.ts';
import { decodePng } from '../tools/png.ts';
import { gameFiles } from './helpers.ts';

/**
 * The lava's edges drawn by the Standard art (lavaEdges.ts): the Remastered look's alone (useOriginals, in Ultima IV
 * and Ultima V alike), and below the world the lava keeps its glow where it runs into the darkened land.
 */
describe('the lava’s edges, as the looks draw them', () => {
  const tiles = lzwDecompress(gameFiles().get('TILES.16'));
  const png = decodePng(readFileSync(new URL('../public/graphics/standard-tiles.png', import.meta.url)));
  const manifest = JSON.parse(readFileSync(new URL('../public/graphics/standard-tiles.json', import.meta.url), 'utf8')) as Manifest;
  const art = (remastered: boolean): StandardArt => {
    const a = new StandardArt(new Uint32Array(png.data.buffer.slice(0)), png.width, manifest);
    if (remastered) a.useOriginals(tiles);
    return a;
  };
  const LAVA = 0x8f;
  const MOUNTAINS = 0x0c;
  /** A square of `map` with `west` in the two columns west of it and itself, `east` in the two east of it. */
  const at = (map: number, own: number, west: number, east: number, x = 40): Place => {
    const around = new Uint8Array(25);
    for (let i = 0; i < 25; i++) around[i] = i % 5 < 2 ? west : i % 5 > 2 ? east : own;
    return { map, x, y: 40, around };
  };
  const drawn = (a: StandardArt, place: Place): number[] => {
    const page = new Uint32Array(HI_WIDTH * CELL);
    a.draw(page, place.around[12], 0, 0, undefined, place);
    return Array.from({ length: CELL * CELL }, (_, i) => page[Math.floor(i / CELL) * HI_WIDTH + (i % CELL)]);
  };

  it('are drawn in the Remastered look: lava beside mountains is crusted at its edge', () => {
    const a = art(true);
    const pool = drawn(a, at(0, LAVA, LAVA, LAVA));
    const edge = drawn(a, at(0, LAVA, LAVA, MOUNTAINS));
    expect(edge).not.toEqual(pool);
    expect(edge.some((v) => CRUST.includes(v))).toBe(true);
  });

  it('are not drawn in the other looks', () => {
    const a = art(false);
    expect(drawn(a, at(0, LAVA, LAVA, MOUNTAINS)).some((v) => CRUST.includes(v))).toBe(false);
    expect(drawn(a, at(0, MOUNTAINS, LAVA, MOUNTAINS)).some((v) => CRUST.includes(v))).toBe(false);
  });

  it('keep the lava bright where it runs into the land below the world', () => {
    const a = art(true);
    const pool = new Set(drawn(a, at(1, LAVA, LAVA, LAVA)));
    // Along a run of mountains' squares beside the lava (where the edge reaches far enough in to be more than crust),
    // the lava's own colours as they are in its pool, undarkened.
    const glowing = Array.from({ length: 10 }, (_, k) => drawn(a, at(1, MOUNTAINS, LAVA, MOUNTAINS, 30 + k)))
      .flat()
      .filter((v) => pool.has(v));
    expect(glowing.length).toBeGreaterThan(100);
  });
});
