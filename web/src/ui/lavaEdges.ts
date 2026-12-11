/**
 * lavaEdges.ts
 *
 * The lava's edges in the Remastered look (the owner's, 2026-12-10): where lava meets the land, the edge wanders by a
 * noise of the world's own, as the waterline does (shore.ts) and the soils' edges do in the other looks (soils.ts) - in
 * whole blocks of the originals' grid (four by four), so it keeps their coarse pixels. The lava runs into the ground
 * beside it, under mountains and hills too (their peaks stand over it, drawn before); the land runs into the lava as
 * the ground it lies on, grass under all that grows or rises on it. Along the edge the lava is crusted dark, cooled
 * rock, thinning out over a block or two. Water, walls and the rest are left alone: nothing runs into or out of them.
 *
 * The noise is the world's, not the square's, so two squares side by side agree where the edge runs. Which block is
 * what is worked out once per square and kept; the colours are read from the sheet as it is drawn, the lava's own
 * frame and all.
 */

import type { Place } from '../game/io.ts';
import { HI } from './framebuffer.ts';
import { Kept, SQUARES_KEPT } from './kept.ts';

/** A tile's pixels: its size on the colour page. */
const N = 16 * HI;
/** A block of the originals' grid: one of their pixels. */
const B = 4;
const LAVA = 0x8f;
const GRASS = 0x05;
/**
 * The land lava meets: swamp, grass, scrub, sand, brush, the woods, hills, mountains and peaks, shrub, rocky grass,
 * flowers, the worn earth.
 */
const LAND = new Set([
  0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x30, 0x31,
  0x32, 0x33,
]);
/** What grows or rises on grass, carried into the lava as the grass beneath it. */
const ON_GRASS = new Set([0x06, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x0f, 0x1e, 0x1f]);

/** How far the edge wanders from the square's side: broadly, and finely. */
const REACH = 16;
const FINE = 5;

const rgba = (r: number, g: number, b: number): number => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
/** The crust along the lava's edge (RGBA in memory order): the cooled rock at the edge itself, then its specks. */
export const CRUST: readonly number[] = [rgba(40, 30, 28), rgba(70, 44, 34)];

/** A block's lot: kept as it is, lava, crust (dark, light), or else the ground tile carried in (0 and up). */
const KEEP = -1;
const MOLTEN = -2;
const CRUST_DARK = -3;
const CRUST_LIGHT = -4;

export interface LavaSheet {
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

export class LavaEdges {
  private readonly kept = new Kept<Int16Array>(SQUARES_KEPT);

  constructor(private readonly sheet: LavaSheet) {}

  /** Whether square `place` is drawn by the lava's edges: lava with land beside it, or land with lava beside it. */
  static drawn(place: Place): boolean {
    const own = place.around[12];
    const lava = own === LAVA;
    if (!lava && !LAND.has(own)) return false;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const t = place.around[(2 + dy) * 5 + 2 + dx];
        if (lava ? LAND.has(t) : t === LAVA) return true;
      }
    return false;
  }

  /** Everything worked out forgotten: the tiles it is drawn from have changed. */
  forget(): void {
    this.kept.clear();
  }

  /**
   * Draw square `place`'s lava edge into `out` (N x N), over what is there. `darken`, below the world, is given the
   * land carried into a lava square to darken as the land about it is (the lava itself keeps its glow).
   */
  draw(out: Uint32Array, place: Place, darken?: (px: Uint32Array) => void): void {
    const key = `${place.map}:${place.x},${place.y}:${place.around.join(',')}`;
    let lots = this.kept.get(key);
    if (!lots) {
      lots = this.work(place);
      this.kept.set(key, lots);
    }
    const carried: number[] = [];
    const per = N / B;
    for (let k = 0; k < lots.length; k++) {
      const lot = lots[k];
      if (lot === KEEP) continue;
      const x = (k % per) * B;
      const y = Math.floor(k / per) * B;
      const v =
        lot === MOLTEN
          ? this.sheet.pixel(LAVA, x, y)
          : lot === CRUST_DARK
            ? CRUST[0]
            : lot === CRUST_LIGHT
              ? CRUST[1]
              : this.sheet.pixel(lot, x, y);
      if (lot >= 0) carried.push(k);
      for (let r = 0; r < B; r++) out.fill(v, (y + r) * N + x, (y + r) * N + x + B);
    }
    if (darken && carried.length) {
      const px = new Uint32Array(carried.length);
      carried.forEach((k, i) => (px[i] = out[Math.floor(k / per) * B * N + (k % per) * B]));
      darken(px);
      carried.forEach((k, i) => {
        const x = (k % per) * B;
        const y = Math.floor(k / per) * B;
        for (let r = 0; r < B; r++) out.fill(px[i], (y + r) * N + x, (y + r) * N + x + B);
      });
    }
  }

  private work(place: Place): Int16Array {
    const sq = (dx: number, dy: number): number =>
      place.around[(2 + Math.max(-2, Math.min(2, dy))) * 5 + 2 + Math.max(-2, Math.min(2, dx))];
    const seed = place.map * 1000 + 57;
    const wa = noise(seed + 1, 44);
    const wb = noise(seed + 2, 44);
    const wc = noise(seed + 3, 13);
    const wd = noise(seed + 4, 13);
    const ox = place.x * N;
    const oy = place.y * N;
    /**
     * What is at the middle of the block at (x, y) (from this square's corner, past its sides too): the tile whose
     * ground shows there once the edge has wandered. Water and the like take nothing and give nothing: there, each
     * square is its own.
     */
    const at = (x: number, y: number): number => {
      const X = ox + x;
      const Y = oy + y;
      const sx = Math.floor(x / N);
      const sy = Math.floor(y / N);
      const home = sq(sx, sy);
      const px = x + wa(X, Y) * REACH + wc(X, Y) * FINE;
      const py = y + wb(X, Y) * REACH + wd(X, Y) * FINE;
      const dx = Math.max(sx - 1, Math.min(sx + 1, Math.floor(px / N)));
      const dy = Math.max(sy - 1, Math.min(sy + 1, Math.floor(py / N)));
      const t = sq(dx, dy);
      if ((t === LAVA || LAND.has(t)) && (home === LAVA || LAND.has(home))) return t;
      return home;
    };
    const lavaLand = (t: number): boolean => LAND.has(t);
    const own = sq(0, 0);
    const per = N / B;
    const lots = new Int16Array(per * per).fill(KEEP);
    for (let by = 0; by < per; by++)
      for (let bx = 0; bx < per; bx++) {
        const x = bx * B + B / 2;
        const y = by * B + B / 2;
        const t = at(x, y);
        const k = by * per + bx;
        if (t === LAVA) {
          // The crust: a block of lava with land a block away is the edge itself; two blocks away, a speck of it now and then.
          const near = [at(x - B, y), at(x + B, y), at(x, y - B), at(x, y + B)].some(lavaLand);
          const far = !near && [at(x - 2 * B, y), at(x + 2 * B, y), at(x, y - 2 * B), at(x, y + 2 * B)].some(lavaLand);
          if (near) lots[k] = CRUST_DARK;
          else if (far && hash(ox + x, oy + y, 59) < 0.55) lots[k] = CRUST_LIGHT;
          else if (own !== LAVA) lots[k] = MOLTEN;
        } else if (own === LAVA && LAND.has(t)) lots[k] = ON_GRASS.has(t) ? GRASS : t;
      }
    return lots;
  }
}
