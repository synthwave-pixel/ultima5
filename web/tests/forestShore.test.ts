import { describe, expect, it } from 'vitest';
import type { Place } from '../src/game/io.ts';
import { Shores } from '../src/ui/shore.ts';
import { CELL } from '../src/ui/standardArt.ts';

/**
 * Shores where the forest meets the water (shore.ts ShoreStyle forest; the owner's, 2026-12-09): the Remastered look (Ultima IV's
 * and Ultima V's alike) lets a wood give and take at the waterline as grass does, its land carried into the water as
 * the grass it grows in. Without it (the other looks) a wood keeps its square.
 */
describe('the forest’s shore', () => {
  const N = CELL;
  const FOREST = 0x0a;
  const GRASS = 0x05;
  const SEA = 0x03;
  const HILLS = 0x0b;
  const SHRUB = 0x0e;
  const ROCKY = 0x0f;
  // A sheet of flat colours: the forest dark green, grass bright green, the waters blue.
  const COLOURS: Record<number, [number, number, number]> = {
    1: [0, 0, 100],
    2: [0, 0, 160],
    3: [0, 0, 220],
    [GRASS]: [0, 200, 0],
    [FOREST]: [0, 90, 0],
    [HILLS]: [120, 100, 60],
    [SHRUB]: [60, 140, 60],
    [ROCKY]: [130, 130, 110],
  };
  const rgba = ([r, g, b]: [number, number, number]): number => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  const sheet = { pixel: (t: number) => rgba(COLOURS[t] ?? [90, 90, 90]), land: () => undefined, roll: () => 0 };
  /** The place of square (x, y) of a map of `rows`. */
  const place = (rows: number[][], x: number, y: number): Place => {
    const around = new Uint8Array(25);
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const r = rows[Math.min(rows.length - 1, Math.max(0, y + dy))];
        around[(dy + 2) * 5 + dx + 2] = r[Math.min(r.length - 1, Math.max(0, x + dx))];
      }
    return { map: 0, x: 100 + x, y: 100 + y, around };
  };
  /** The squares of the column `x` drawn, with the forest in the shores or not: each pixel's RGBA. */
  const column = (rows: number[][], x: number, forest: boolean): Uint32Array[] => {
    const shores = new Shores(sheet);
    shores.style = { block: 4, sand: null, forest };
    return rows.map((r, y) => {
      const out = new Uint32Array(N * N).fill(rgba(COLOURS[r[x]]));
      const p = place(rows, x, y);
      if (Shores.drawn(p, forest)) shores.draw(out, p);
      return out;
    });
  };
  const count = (squares: Uint32Array[], colour: [number, number, number]): number =>
    squares.reduce((n, sq) => n + sq.filter((v) => v === rgba(colour)).length, 0);
  // The forest to the west, the sea to the east, the coast straight down between columns 1 and 2.
  const coast = Array.from({ length: 8 }, () => [FOREST, FOREST, SEA, SEA]);

  it('lets the water into the forest’s squares, and carries the forest’s land into the water as grass', () => {
    const wood = column(coast, 1, true);
    const sea = column(coast, 2, true);
    const wet = wood.reduce((n, sq) => n + sq.filter((v) => ((v >> 16) & 0xff) > ((v >> 8) & 0xff)).length, 0);
    expect(wet).toBeGreaterThan(200); // water has bitten into the wood, as into grass (tests/shore.test.ts)
    expect(count(sea, COLOURS[GRASS])).toBeGreaterThan(200); // a beach of grass bulging into the water
    expect(count(sea, COLOURS[FOREST])).toBe(0); // never trees standing in the water
  });

  it('leaves the forest its square where the style does not ask for it', () => {
    expect(Shores.drawn(place(coast, 1, 0), false)).toBe(false);
    expect(Shores.drawn(place(coast, 1, 0), true)).toBe(true);
    const sea = column(coast, 2, false);
    expect(count(sea, COLOURS[GRASS])).toBe(0);
    expect(count(sea, COLOURS[FOREST])).toBe(0);
  });

  it('leaves a forest with no water beside it alone', () => {
    const inland = Array.from({ length: 5 }, () => [FOREST, FOREST, FOREST, FOREST, FOREST]);
    expect(Shores.drawn(place(inland, 2, 2), true)).toBe(false);
  });
  // The hills go with the woods (the owner's, 2026-12-10): with the style's forest they meet the water as grass does.
  it('lets the water into the hills’ squares with the forest, their land carried into the water as grass', () => {
    const hills = Array.from({ length: 8 }, () => [HILLS, HILLS, SEA, SEA]);
    const land = column(hills, 1, true);
    const sea = column(hills, 2, true);
    const wet = land.reduce((n, sq) => n + sq.filter((v) => ((v >> 16) & 0xff) > ((v >> 8) & 0xff) + 100).length, 0);
    expect(wet).toBeGreaterThan(200);
    expect(count(sea, COLOURS[GRASS])).toBeGreaterThan(200);
    expect(count(sea, COLOURS[HILLS])).toBe(0);
  });

  it('leaves the hills their square without the forest', () => {
    const hills = Array.from({ length: 8 }, () => [HILLS, HILLS, SEA, SEA]);
    expect(Shores.drawn(place(hills, 1, 0), false)).toBe(false);
  });

  // Shrub and rocky grass are grass (Ultima V's own; Ultima IV has neither): soft ground at the waterline in every
  // look that draws shores, carried into the water as the grass they lie on.
  for (const [name, t] of [
    ['shrub', SHRUB],
    ['rocky grass', ROCKY],
  ] as const)
    it(`lets the water into ${name} as into grass, with or without the forest`, () => {
      const coast = Array.from({ length: 8 }, () => [t, t, SEA, SEA]);
      expect(Shores.drawn(place(coast, 1, 0), false)).toBe(true);
      const sea = column(coast, 2, false);
      expect(count(sea, COLOURS[GRASS])).toBeGreaterThan(200);
      expect(count(sea, COLOURS[t])).toBe(0);
    });
});
