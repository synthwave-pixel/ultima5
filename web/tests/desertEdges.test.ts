import { describe, expect, it } from 'vitest';
import type { Place } from '../src/game/io.ts';
import { DesertEdges } from '../src/ui/desertEdges.ts';
import { CELL } from '../src/ui/standardArt.ts';

/**
 * The desert's edges in the Remastered look (desertEdges.ts; the owner's, 2026-12-10): the grass grows into the sand,
 * the sand never into the grass, so the trees and the brush beside the desert keep their squares. How far it reaches
 * wanders by the world's noise, tufted along its edge; the water, the huts and the like give no grass.
 */
describe('the edges of the desert', () => {
  const N = CELL;
  const DESERT = 0x07;
  const GRASS = 0x05;
  const FOREST = 0x0a;
  const FLOWERS = 0x1e;
  const RIVER = 0x63;
  const SEA = 0x02;
  const CACTUS = 0x2f;
  const MIRAGE = 0x1c;
  const HUT = 0x10;
  const COLOURS: Record<number, [number, number, number]> = {
    [DESERT]: [160, 130, 90],
    [GRASS]: [0, 200, 0],
    [FOREST]: [0, 90, 0],
    [SEA]: [0, 0, 200],
  };
  const rgba = ([r, g, b]: [number, number, number]): number => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  const sheet = { pixel: (t: number) => rgba(COLOURS[t] ?? [90, 90, 90]) };
  const SAND = rgba(COLOURS[DESERT]);
  const GREEN = rgba(COLOURS[GRASS]);
  const place = (rows: number[][], x: number, y: number): Place => {
    const around = new Uint8Array(25);
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const r = rows[Math.min(rows.length - 1, Math.max(0, y + dy))];
        around[(dy + 2) * 5 + dx + 2] = r[Math.min(r.length - 1, Math.max(0, x + dx))];
      }
    return { map: 0, x: 100 + x, y: 100 + y, around };
  };
  /** The squares of column `x` drawn, each its own tile's colour (or `fill`'s), then the desert's edges over them. */
  const column = (rows: number[][], x: number, fill?: (t: number, i: number) => number): Uint32Array[] => {
    const edges = new DesertEdges(sheet);
    return rows.map((r, y) => {
      const t = r[x];
      const out = Uint32Array.from({ length: N * N }, (_, i) => fill?.(t, i) ?? rgba(COLOURS[t] ?? [90, 90, 90]));
      const p = place(rows, x, y);
      if (DesertEdges.drawn(p)) edges.draw(out, p);
      return out;
    });
  };
  const count = (squares: Uint32Array[], v: number): number => squares.reduce((n, sq) => n + sq.filter((p) => p === v).length, 0);
  // Desert to the west, grass to the east, the edge straight down between columns 1 and 2.
  const field = (east: number): number[][] => Array.from({ length: 8 }, () => [DESERT, DESERT, east, east]);

  it('is drawn on the desert beside the grass, and never on the grass', () => {
    expect(DesertEdges.drawn(place(field(GRASS), 1, 0))).toBe(true);
    expect(DesertEdges.drawn(place(field(GRASS), 2, 0))).toBe(false);
    expect(DesertEdges.drawn(place(field(GRASS), 0, 0))).toBe(false);
    for (const east of [FOREST, FLOWERS, RIVER]) expect(DesertEdges.drawn(place(field(east), 1, 0)), east.toString(16)).toBe(true);
    for (const east of [SEA, HUT]) expect(DesertEdges.drawn(place(field(east), 1, 0)), east.toString(16)).toBe(false);
  });

  it('grows the grass into the sand near the edge only', () => {
    const sand = column(field(GRASS), 1);
    expect(count(sand, GREEN)).toBeGreaterThan(500);
    // The western half of the sand's square stays sand.
    for (const sq of sand) for (let y = 0; y < N; y++) for (let x = 0; x < N / 2; x++) expect(sq[y * N + x]).toBe(SAND);
  });

  it('grows plain grass in from the woods, the flowers and the rivers', () => {
    for (const east of [FOREST, FLOWERS, RIVER]) {
      const sand = column(field(east), 1);
      expect(count(sand, GREEN), east.toString(16)).toBeGreaterThan(500);
      expect(count(sand, rgba(COLOURS[FOREST])), east.toString(16)).toBe(0);
    }
  });

  it('changes whole blocks of the originals’ grid (4 by 4)', () => {
    for (const sq of column(field(GRASS), 1))
      for (let by = 0; by < N; by += 4)
        for (let bx = 0; bx < N; bx += 4) for (let i = 0; i < 16; i++) expect(sq[(by + (i >> 2)) * N + bx + (i & 3)]).toBe(sq[by * N + bx]);
  });

  it('agrees with itself: the same square drawn twice is the same', () => {
    expect(column(field(GRASS), 1)).toEqual(column(field(GRASS), 1));
  });

  it('grows the grass over a cactus’s and a mirage’s sand, never over the cactus or the pool', () => {
    const MARK = rgba([1, 2, 3]);
    // The thing drawn in the middle of its square, the desert's sand round it.
    const drawn = (t: number, i: number): number =>
      (t === CACTUS || t === MIRAGE) && Math.abs((i % N) - N / 2) < 8
        ? MARK
        : t === CACTUS || t === MIRAGE
          ? SAND
          : rgba(COLOURS[t] ?? [90, 90, 90]);
    for (const thing of [CACTUS, MIRAGE]) {
      const rows = Array.from({ length: 8 }, () => [DESERT, thing, GRASS, GRASS]);
      expect(DesertEdges.drawn(place(rows, 1, 0)), thing.toString(16)).toBe(true);
      const squares = column(rows, 1, drawn);
      expect(count(squares, GREEN), thing.toString(16)).toBeGreaterThan(200);
      expect(count(squares, MARK), thing.toString(16)).toBe(8 * 15 * N);
    }
  });

  it('leaves the water to the shores: sand beside the sea alone', () => {
    const shore = column(field(SEA), 1);
    expect(count(shore, GREEN)).toBe(0);
  });
});
