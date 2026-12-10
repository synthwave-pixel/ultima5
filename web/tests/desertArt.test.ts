import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lzwDecompress } from '../src/data/lzw.ts';
import type { Place } from '../src/game/io.ts';
import { HI_WIDTH } from '../src/ui/framebuffer.ts';
import { DESERT_SAND, GRASS, TONED } from '../src/ui/originals.ts';
import { CELL, type Manifest, StandardArt } from '../src/ui/standardArt.ts';
import { decodePng } from '../tools/png.ts';
import { gameFiles } from './helpers.ts';

/**
 * The desert as the Remastered look draws it (the owner's, 2026-12-10): a muted tan sand, its ripples a shade either
 * side of it - the mirage's sand and the specks at the cactus's foot the same - and the grass grown into it at its
 * edges (desertEdges.ts), the grass's own squares untouched.
 */
describe('the desert, as the Remastered look draws it', () => {
  const tiles = lzwDecompress(gameFiles().get('TILES.16'));
  const png = decodePng(readFileSync(new URL('../public/graphics/standard-tiles.png', import.meta.url)));
  const manifest = JSON.parse(readFileSync(new URL('../public/graphics/standard-tiles.json', import.meta.url), 'utf8')) as Manifest;
  const art = (remastered: boolean): StandardArt => {
    const a = new StandardArt(new Uint32Array(png.data.buffer.slice(0)), png.width, manifest);
    if (remastered) a.useOriginals(tiles);
    return a;
  };
  const DESERT = 0x07;
  const GRASS_TILE = 0x05;
  const CACTUS = 0x2f;
  const MIRAGE = 0x1c;
  const NEAR_MIRAGE = 0xdd;
  const rgba = (c: number): number => (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
  const SAND = new Set(DESERT_SAND.map(rgba));
  /** A square with `west` in the two columns west of it and itself, `east` in the two east of it. */
  const at = (own: number, west: number, east: number): Place => {
    const around = new Uint8Array(25);
    for (let i = 0; i < 25; i++) around[i] = i % 5 < 2 ? west : i % 5 > 2 ? east : own;
    return { map: 0, x: 40, y: 40, around };
  };
  const drawn = (a: StandardArt, place: Place, ground?: number): number[] => {
    const page = new Uint32Array(HI_WIDTH * CELL);
    a.draw(page, place.around[12], 0, 0, ground, place);
    return Array.from({ length: CELL * CELL }, (_, i) => page[Math.floor(i / CELL) * HI_WIDTH + (i % CELL)]);
  };

  it('draws the sand in its three tans and nothing else', () => {
    expect(new Set(drawn(art(true), at(DESERT, DESERT, DESERT)))).toEqual(SAND);
  });

  it('draws the mirage on the same sand, the desert’s pattern round its pool', () => {
    const a = art(true);
    const sand = drawn(a, at(DESERT, DESERT, DESERT));
    const mirage = drawn(a, at(MIRAGE, DESERT, DESERT));
    // Its top-left corner, well away from the pool, as the desert's own.
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) expect(mirage[y * CELL + x]).toBe(sand[y * CELL + x]);
    expect(mirage.filter((v) => SAND.has(v)).length).toBeGreaterThan(CELL * CELL * 0.6);
  });

  it('leaves no orange specks at the cactus’s foot, nor on the mirage: their sand is the desert’s', () => {
    const a = art(true);
    const orange = new Set([rgba(TONED[6]), rgba(TONED[14])]);
    expect(drawn(a, at(CACTUS, DESERT, DESERT), DESERT).filter((v) => orange.has(v))).toEqual([]);
    expect(drawn(a, at(MIRAGE, DESERT, DESERT)).filter((v) => orange.has(v) || v === rgba(TONED[0]))).toEqual([]);
  });

  it('draws the mirage up close (0xdd) as the bare desert, in either look: the water gone, no sparkle', () => {
    // The map keeps the mirage (0x1c); a square or two off the game shows 0xdd there (world.ts overlayActors), the
    // EGA's own picture of which is the desert's to the pixel.
    for (const remastered of [false, true]) {
      const a = art(remastered);
      const page = new Uint32Array(HI_WIDTH * CELL);
      a.draw(page, NEAR_MIRAGE, 0, 0, undefined, at(MIRAGE, DESERT, DESERT));
      const near = Array.from({ length: CELL * CELL }, (_, i) => page[Math.floor(i / CELL) * HI_WIDTH + (i % CELL)]);
      expect(near).toEqual(drawn(a, at(DESERT, DESERT, DESERT)));
    }
  });

  it('grows the grass into the sand beside it, and leaves the grass’s square alone', () => {
    const a = art(true);
    const edge = drawn(a, at(DESERT, DESERT, GRASS_TILE));
    expect(edge.filter((v) => v === rgba(GRASS.ground) || v === rgba(GRASS.blade)).length).toBeGreaterThan(200);
    expect(drawn(a, at(GRASS_TILE, DESERT, GRASS_TILE))).toEqual(drawn(a, at(GRASS_TILE, GRASS_TILE, GRASS_TILE)));
  });

  it('grows the grass in where the desert meets the water too: the waterline over it, not instead of it', () => {
    const a = art(true);
    // Sea to the north of the sand, grass to its east.
    const around = new Uint8Array(25).fill(DESERT);
    for (let i = 0; i < 25; i++) if (i < 10) around[i] = 0x02;
    for (let i = 0; i < 25; i++) if (i >= 10 && i % 5 > 2) around[i] = GRASS_TILE;
    const sq = drawn(a, { map: 0, x: 40, y: 40, around });
    expect(sq.filter((v) => v === rgba(GRASS.ground) || v === rgba(GRASS.blade)).length).toBeGreaterThan(200);
  });

  it('lays a river’s banks among flowers with grass, not the sand of the one desert square beside it (at 205,56)', () => {
    const a = art(true);
    // The map round the river at 205,56: flowers and brush about it, the desert to its west.
    const rows = ['1f 08 6c 08 08', '07 1f 62 64 63', '07 07 63 65 60', '07 1f 62 61 68', '07 07 1f 08 66'];
    const around = Uint8Array.from(rows.flatMap((r) => r.split(' ').map((h) => parseInt(h, 16))));
    const sq = drawn(a, { map: 0, x: 205, y: 56, around });
    expect(sq.filter((v) => SAND.has(v)).length).toBeLessThan(CELL * CELL * 0.1);
  });

  it('grows the grass in on a desert square by the coast as well (at 204,16), the shore drawn first', () => {
    const a = art(true);
    const rows = ['03 03 03 03 02', '34 35 34 35 03', '05 1e 07 1f 35', '1e 07 07 07 1f', '07 07 07 1f 05'];
    const around = Uint8Array.from(rows.flatMap((r) => r.split(' ').map((h) => parseInt(h, 16))));
    const sq = drawn(a, { map: 0, x: 204, y: 16, around });
    // The flowers to the west and east: grass along both sides of the square, not a straight wall of sand.
    const grassy = (v: number): boolean => v === rgba(GRASS.ground) || v === rgba(GRASS.blade);
    const side = (x0: number): number => Array.from({ length: CELL }, (_, y) => sq[y * CELL + x0]).filter(grassy).length;
    expect(side(0)).toBeGreaterThan(CELL / 2);
    expect(side(CELL - 1)).toBeGreaterThan(CELL / 2);
  });
});
