/**
 * desertEdges.ts
 *
 * The desert's edges in the Remastered look (the owner's, 2026-12-10): where the desert meets the grass, the grass
 * grows into the sand - never the sand into the grass, so the trees, the brush and the flowers beside the desert keep
 * their squares whole. How far it reaches into a square of sand wanders by a noise of the world's own, from about a
 * quarter of the square to a half, and along its edge the grass and the sand are tufted into each other, which tells it
 * from the waterline's smooth sand (shore.ts). All of it in whole blocks of the originals' grid (four by four), so it
 * keeps their coarse pixels.
 *
 * The grass comes from every square of grass, whatever grows or stands on it: the woods, the hills, the flowers, the
 * worn earth and the rivers' banks; it is drawn as plain grass. The water gives none: where the desert meets it, the
 * waterline is the edge (shore.ts). A cactus's and a mirage's squares are the desert's sand round what stands in them,
 * and the grass grows over that sand alone.
 *
 * The noise is the world's, not the square's, so two squares side by side agree where the edge runs. Which blocks are
 * grass is worked out once per square and kept; the colours are read from the sheet as it is drawn.
 */

import type { Place } from '../game/io.ts';
import { HI } from './framebuffer.ts';
import { Kept, SQUARES_KEPT } from './kept.ts';

/** A tile's pixels: its size on the colour page. */
const N = 16 * HI;
/** A block of the originals' grid: one of their pixels. */
const B = 4;
const DESERT = 0x07;
const GRASS = 0x05;
/** What stands in the desert on its sand: the cactus, the mirage (a pool seen from afar). */
const ON_SAND = new Set([0x2f, 0x1c]);
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/**
 * The grass the desert meets: grass, scrub, brush, the woods, the hills, shrub, rocky grass, flowers, the worn earth
 * and its edges, the rivers and their bridges.
 */
const GRASSY = new Set([
  0x05,
  0x06,
  0x08,
  0x09,
  0x0a,
  0x0b,
  0x0e,
  0x0f,
  0x1e,
  0x1f,
  ...range(0x20, 0x26),
  ...range(0x30, 0x33),
  ...range(0x60, 0x6f),
]);

/** How far the grass reaches into the sand: at most, and how finely its edge wanders; how wide the tufted band is. */
const DEPTH = 22;
const FINE = 5;
const TUFTS = 6;

export interface DesertSheet {
  /** A pixel of a tile's cell (RGBA in memory order). */
  pixel(tile: number, x: number, y: number): number;
}

const hash = (x: number, y: number, s: number): number =>
  (((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(s, 83492791)) >>> 0) % 10007) / 10007;

/** A smooth noise over the world's pixels, features about `scale` apart, from -1 to 1. */
function noise(seed: number, scale: number): (x: number, y: number) => number {
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / scale;
    const fy = y / scale;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = ease(fx - i);
    const v = ease(fy - j);
    const h = (a: number, b: number): number => hash(a & 0xffff, b & 0xffff, seed);
    return ((h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v) * 2 - 1;
  };
}
const broad = noise(71, 40);
const fine = noise(73, 11);

export class DesertEdges {
  private readonly kept = new Kept<Uint8Array>(SQUARES_KEPT);

  constructor(private readonly sheet: DesertSheet) {}

  /** Whether square `place` is drawn by the desert's edges: the desert's sand (or a cactus's, a mirage's) beside grass. */
  static drawn(place: Place): boolean {
    const own = place.around[12];
    if (own !== DESERT && !ON_SAND.has(own)) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (GRASSY.has(place.around[(2 + dy) * 5 + 2 + dx])) return true;
    return false;
  }

  /** Everything worked out forgotten: the tiles it is drawn from have changed. */
  forget(): void {
    this.kept.clear();
  }

  /** Draw the grass grown into square `place`'s sand into `out` (N x N), over what is there. */
  draw(out: Uint32Array, place: Place): void {
    const key = `${place.map}:${place.x},${place.y}:${place.around.join(',')}`;
    let grass = this.kept.get(key);
    if (!grass) {
      grass = this.work(place);
      this.kept.set(key, grass);
    }
    const whole = place.around[12] === DESERT;
    const per = N / B;
    for (let k = 0; k < grass.length; k++) {
      if (!grass[k]) continue;
      const bx = (k % per) * B;
      const by = Math.floor(k / per) * B;
      const v = this.sheet.pixel(GRASS, bx, by);
      for (let r = 0; r < B; r++)
        for (let c = 0; c < B; c++) {
          const i = (by + r) * N + bx + c;
          // On a cactus's or a mirage's square, only its sand: what stands there stands.
          if (whole || out[i] === this.sheet.pixel(DESERT, bx + c, by + r)) out[i] = v;
        }
    }
  }

  /** Which of the square's blocks the grass has grown over (1), row by row. */
  private work(place: Place): Uint8Array {
    const sides: [number, number][] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (GRASSY.has(place.around[(2 + dy) * 5 + 2 + dx])) sides.push([dx, dy]);
    const per = N / B;
    const grass = new Uint8Array(per * per);
    for (let by = 0; by < per; by++)
      for (let bx = 0; bx < per; bx++) {
        const x = bx * B + B / 2;
        const y = by * B + B / 2;
        const X = place.x * N + x;
        const Y = place.y * N + y;
        // How far the grass reaches here: the world's noise, so the squares either side of a seam agree.
        const depth = DEPTH * (0.55 + 0.45 * broad(X, Y)) + fine(X, Y) * FINE;
        // How far this block is from the nearest grass: rounded about a corner the grass touches.
        let near = Infinity;
        for (const [dx, dy] of sides) {
          const ax = dx < 0 ? x : dx > 0 ? N - x : 0;
          const ay = dy < 0 ? y : dy > 0 ? N - y : 0;
          near = Math.min(near, Math.hypot(ax, ay));
        }
        // Along the edge, tufts: grass and sand at random, a block at a time.
        const on = Math.abs(near - depth) < TUFTS ? hash(X, Y, 79) < 0.5 : near < depth;
        if (on) grass[by * per + bx] = 1;
      }
    return grass;
  }
}
