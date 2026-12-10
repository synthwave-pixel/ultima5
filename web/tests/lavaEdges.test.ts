import { describe, expect, it } from 'vitest';
import type { Place } from '../src/game/io.ts';
import { CRUST, LavaEdges } from '../src/ui/lavaEdges.ts';
import { CELL } from '../src/ui/standardArt.ts';

/**
 * Lava's edges in the Remastered look (lavaEdges.ts; the owner's, 2026-12-10): where lava meets the land the edge
 * wanders by the world's noise in whole blocks of the originals' grid, as the waterline does, the lava crusted dark
 * along it. The land carried into the lava is the ground it lies on (grass under the mountains); nothing runs into or
 * out of the water.
 */
describe('the edges of the lava', () => {
  const N = CELL;
  const LAVA = 0x8f;
  const GRASS = 0x05;
  const MOUNTAINS = 0x0c;
  const SEA = 0x02;
  const COLOURS: Record<number, [number, number, number]> = {
    [LAVA]: [230, 40, 0],
    [GRASS]: [0, 200, 0],
    [MOUNTAINS]: [120, 120, 120],
    [SEA]: [0, 0, 200],
  };
  const rgba = ([r, g, b]: [number, number, number]): number => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  const sheet = { pixel: (t: number) => rgba(COLOURS[t] ?? [90, 90, 90]) };
  const place = (rows: number[][], x: number, y: number, map = 0): Place => {
    const around = new Uint8Array(25);
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const r = rows[Math.min(rows.length - 1, Math.max(0, y + dy))];
        around[(dy + 2) * 5 + dx + 2] = r[Math.min(r.length - 1, Math.max(0, x + dx))];
      }
    return { map, x: 100 + x, y: 100 + y, around };
  };
  /** The squares of column `x` drawn, each from its own tile's colour: each pixel's RGBA. */
  const column = (rows: number[][], x: number, darken?: (px: Uint32Array) => void): Uint32Array[] => {
    const edges = new LavaEdges(sheet);
    return rows.map((r, y) => {
      const out = new Uint32Array(N * N).fill(rgba(COLOURS[r[x]]));
      const p = place(rows, x, y);
      if (LavaEdges.drawn(p)) edges.draw(out, p, darken);
      return out;
    });
  };
  const count = (squares: Uint32Array[], v: number): number => squares.reduce((n, sq) => n + sq.filter((p) => p === v).length, 0);
  const crusted = (squares: Uint32Array[]): number => CRUST.reduce((n, c) => n + count(squares, c), 0);
  // Lava to the west, mountains to the east, the edge straight down between columns 1 and 2.
  const field = Array.from({ length: 8 }, () => [LAVA, LAVA, MOUNTAINS, MOUNTAINS]);

  it('is drawn where lava and land meet, and nowhere else', () => {
    expect(LavaEdges.drawn(place(field, 1, 0))).toBe(true);
    expect(LavaEdges.drawn(place(field, 2, 0))).toBe(true);
    expect(LavaEdges.drawn(place(field, 3, 0))).toBe(false);
    const pool = Array.from({ length: 5 }, () => [LAVA, LAVA, LAVA, LAVA, LAVA]);
    expect(LavaEdges.drawn(place(pool, 2, 2))).toBe(false);
    const sea = Array.from({ length: 5 }, () => [LAVA, LAVA, SEA, SEA, SEA]);
    expect(LavaEdges.drawn(place(sea, 1, 2))).toBe(false);
    expect(LavaEdges.drawn(place(sea, 2, 2))).toBe(false);
  });

  it('runs the lava into the land beside it, only near the edge', () => {
    const land = column(field, 2);
    expect(count(land, rgba(COLOURS[LAVA])) + crusted(land)).toBeGreaterThan(200);
    // The far half of the land's square is its own.
    for (const sq of land) for (let y = 0; y < N; y++) for (let x = N / 2; x < N; x++) expect(sq[y * N + x]).toBe(rgba(COLOURS[MOUNTAINS]));
  });

  it('carries the land into the lava as the grass it lies on, never the mountains', () => {
    const lava = column(field, 1);
    expect(count(lava, rgba(COLOURS[GRASS]))).toBeGreaterThan(200);
    expect(count(lava, rgba(COLOURS[MOUNTAINS]))).toBe(0);
  });

  it('crusts the lava dark along the edge, and not away from it', () => {
    expect(crusted(column(field, 1)) + crusted(column(field, 2))).toBeGreaterThan(100);
    const deep = Array.from({ length: 8 }, () => [LAVA, LAVA, LAVA, LAVA, MOUNTAINS]);
    expect(crusted(column(deep, 1))).toBe(0);
  });

  it('changes whole blocks of the originals’ grid (4 by 4)', () => {
    for (const sq of [...column(field, 1), ...column(field, 2)])
      for (let by = 0; by < N; by += 4)
        for (let bx = 0; bx < N; bx += 4) for (let i = 0; i < 16; i++) expect(sq[(by + (i >> 2)) * N + bx + (i & 3)]).toBe(sq[by * N + bx]);
  });

  it('leaves the water alone beside lava and land', () => {
    const shore = Array.from({ length: 8 }, () => [SEA, LAVA, MOUNTAINS, MOUNTAINS]);
    const lava = column(shore, 1);
    expect(count(lava, rgba(COLOURS[SEA]))).toBe(0);
    expect(LavaEdges.drawn(place(shore, 0, 0))).toBe(false);
  });

  it('darkens, below the world, only the land it carries into the lava', () => {
    const MARK = rgba([1, 2, 3]);
    const lava = column(field, 1, (px) => px.fill(MARK));
    expect(count(lava, MARK)).toBeGreaterThan(200);
    expect(count(lava, rgba(COLOURS[GRASS]))).toBe(0);
    expect(count(lava, rgba(COLOURS[LAVA]))).toBeGreaterThan(0);
  });
});
