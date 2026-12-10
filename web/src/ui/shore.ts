/**
 * shore.ts
 *
 * The Standard look's shores, drawn from the map (docs/art-brief.md §0,
 * rule 7): where land meets water - on Britannia and in the Underworld,
 * in the settlements and on the combat map - the
 * waterline is not a tile's edge but wanders by a noise of the world's own
 * pixels, so it runs on unbroken from square to square - along a river, and
 * along a straight coast, where land bulges into the water squares and
 * little bays bite into the land. Only soft ground takes part: a mountain, a
 * wood or a building keeps its square.
 *
 * By the water: a paler shelf of shallows, the bank damp beside it, and
 * then, where river water runs through swamp, the old charts' stipple of a
 * sandy bottom; everywhere else, the engraved map's lines following the
 * shore. The sea's depths (the map's deep, medium and shallow squares) are
 * blended from square to square, and its ripples' light dimmed in broad
 * patches, so the squares do not show.
 *
 * All of it on the tiles' own grain (the art direction's rule 8): which
 * ground a pixel shows, and how pale, marked or damp it is, is settled a
 * block of four at a time, and the waterline wanders by whole pixels of the
 * grid - only the water's own ripples, rolling through, are finer.
 *
 * A set drawn on the originals' coarser grid (Modern PC, ShoreStyle) has
 * its shore settled a block of sixteen at a time instead, as its tiles'
 * pixels are - the waterline, the shallows, the lines, the damp - and a
 * fringe of sand specks along the grass by the water, thick at the
 * waterline and thinning inland, so every grass coast has its beach. Its
 * deep water is not blended with the next: its waters are the originals'
 * own, each with ripples of its own, and the two at part strength showed
 * both, ghosted - a smeared band where deep met shallower water. Each block
 * there is the deep's water or the next's, whole, the deep taking more of
 * them the nearer its square, in patches wandering by the world's noise.
 * The shallows still blend into the water, a soft glow.
 *
 * Each square's shore is worked out once (which pixels are land and which
 * water, where each takes its colour from, how far each is from the shore)
 * and kept; a frame only samples the rolling water through it.
 */

import type { Place } from '../game/io.ts';
import { HI } from './framebuffer.ts';
import { Kept, SQUARES_KEPT } from './kept.ts';

/** A tile's pixels: its size on the colour page. */
const N = 16 * HI;

/** What the shores are drawn from: the tile sheet. */
export interface ShoreSheet {
  /** A pixel of a tile (RGBA in memory order), as it first shows. */
  pixel(tile: number, x: number, y: number): number;
  /** Whether pixel (x, y) of a bank tile (a river's, a coast's corner) is its land; undefined for any other tile. */
  land(tile: number, x: number, y: number): boolean | undefined;
  /** How far a water tile has rolled, this tick, in pixels. */
  roll(tile: number): number;
}

const WATER = new Set([0x01, 0x02, 0x03]);
/** What a pixel of a shore is, before and after the wander (Shores work): water, soft land or hard land. */
const IS_WATER = 0;
const IS_SOFT = 1;
const IS_HARD = 2;
/**
 * The ground that gives and takes at a shore: swamp, grass, scrub, sand, brush, shrub, rocky grass, the worn earth,
 * flowering grass.
 */
const SOFT = new Set([
  0x04, 0x05, 0x06, 0x07, 0x08, 0x0e, 0x0f, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x30, 0x31, 0x32, 0x33,
]);
/** The desert: its sand carried onto a bank in most looks (ShoreStyle grassBanks). */
const DESERT = 0x07;
/** The grounds a bank's land is laid with: the most of those round it. */
const GROUNDS = new Set([0x04, 0x05, 0x06, 0x07, 0x08]);
/**
 * The bushes and stones of scrub, brush, shrub and rocky grass are drawn in: carried into the water, each is the grass
 * they lie on.
 */
const BARE: Record<number, number> = { 0x06: 0x05, 0x08: 0x05, 0x0e: 0x05, 0x0f: 0x05 };
/**
 * A river runs under a bridge (north to south under 0x6a, east to west under 0x6b), and down a waterfall (its four
 * frames, 0xd4 to 0xd7, north to south): its banks and shore are drawn as that river's.
 */
const BRIDGED: Record<number, number> = { 0x6a: 0x60, 0x6b: 0x61, 0xd4: 0x60, 0xd5: 0x60, 0xd6: 0x60, 0xd7: 0x60 };
/**
 * The land that takes part in a shore where the style says so (ShoreStyle forest): the forest, the deep forest and the
 * hills (the owner's, 2026-12-10), each carried into the water as grass.
 */
const FOREST = new Set([0x09, 0x0a, 0x0b]);
const SWAMP = 0x04;
const RIVER_WATER = 0x02;

/** The grass a sand fringe is strewn on: the grass, and the paths and the dirt edges, which lie on it. */
const GRASSY = new Set([0x05, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x30, 0x31, 0x32, 0x33]);
/** The paths and the dirt edges, carried onto a bank's land on the originals' grid as the grass they lie on. */
const ROADS = new Set([0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x30, 0x31, 0x32, 0x33]);

/**
 * How a set draws its shores: `block`, the pixels of the colour page settled together (2, the grid of 32; 4, the
 * originals' grid of 16); `sand`, the specks of a fringe of sand along the grass by the water (0xRRGGBB), or none.
 */
export interface ShoreStyle {
  block: 2 | 4;
  sand: readonly number[] | null;
  /**
   * Whether the forest and the hills give and take at a shore as soft ground does, their land carried into the water as
   * grass (the Remastered look's, Ultima IV's and Ultima V's; the owner's 2026-12-09, the hills 2026-12-10); otherwise
   * a wood or a hill keeps its square.
   */
  forest?: boolean;
  /**
   * Whether a river's or a coast's bank beside the desert is laid with grass rather than carrying the desert's sand on
   * (the Remastered look's, whose grass grows into the desert from its banks as from all grass, desertEdges.ts; the
   * owner's 2026-12-10): carried, the sand stood in the bank's square as a square of its own.
   */
  grassBanks?: boolean;
}

/** The rivers, by tile: their own (0x60 to 0x6f) and those running under a bridge or down a fall (BRIDGED). */
const RIVERS = Uint8Array.from({ length: 0x200 }, (_, t) => ((t >= 0x60 && t <= 0x6f) || t in BRIDGED ? 1 : 0));
const isRiver = (t: number): boolean => RIVERS[t] === 1;

/** The largest distance kept (pixels): the shallows, the stipple and the lines are all within it. */
const R = 12;
/** How far the waterline wanders (pixels). */
const WANDER = 16;
/** The margin round a square worked out with it, for the distances; and its size with the margin. */
const M = R + 2; // even: a block of the grid here is a block of the square
const E = N + 2 * M;
/** The wander is sampled every STEP pixels and blended between: its noises are far broader than that. */
const STEP = 4;
const G = E / STEP + 2;

const hash = (x: number, y: number, s: number): number =>
  (((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(s, 83492791)) >>> 0) % 10007) / 10007;

/** A smooth noise over the world's pixels, features about `scale` apart. */
function noise(seed: number, scale: number): (x: number, y: number) => number {
  return (x, y) => {
    const fx = x / scale;
    const fy = y / scale;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const tu = fx - i;
    const tv = fy - j;
    const u = tu * tu * (3 - 2 * tu);
    const v = tv * tv * (3 - 2 * tv);
    const i0 = i & 0xffff;
    const i1 = (i + 1) & 0xffff;
    const j0 = j & 0xffff;
    const j1 = (j + 1) & 0xffff;
    return (hash(i0, j0, seed) * (1 - u) + hash(i1, j0, seed) * u) * (1 - v) + (hash(i0, j1, seed) * (1 - u) + hash(i1, j1, seed) * u) * v;
  };
}

/** What a pixel of a square shows: the square's own tile, as drawn (darkened by `shade`); */
const OWN = 0;
/** ground carried from a neighbour (or laid on a bank's land), tile `from` at (lx, ly); */
const GROUND = 1;
/** or water, the river's or the sea's by depth, at (lx, ly) of it. */
const WET = 2;

/** A square's shore, worked out. */
interface Shore {
  mode: Uint8Array;
  /** For ground, the tile it is; for water, the river's water tile, or -1 for the sea. */
  from: Int16Array;
  lx: Uint8Array;
  ly: Uint8Array;
  /** The sea's depth, 0 to 255 for shallow to deep; on the originals' grid 0 to 127, then 127 or 254 (the deep whole). */
  depth: Uint8Array;
  /** How much of the sea ripples' light shows here, 0 to 255. */
  glint: Uint8Array;
  /** The shallows' paleness, 0 to 255. */
  shelf: Uint8Array;
  /** A mark on the water: 0 none, 1 a grain of sand, 2 a line; and how strongly (0 to 255). */
  mark: Uint8Array;
  markA: Uint8Array;
  /** The damp of the bank, darkening the land, 0 to 255. */
  shade: Uint8Array;
  /** A speck of the sand fringe: 0 none, else which of the style's sand colours, from 1. */
  sand: Uint8Array;
}

const PALE: [number, number, number] = [104, 150, 170];
const SAND: [number, number, number] = [214, 196, 150];
const LINE: [number, number, number] = [200, 228, 250];
const DAMP: [number, number, number] = [6, 10, 12];

export class Shores {
  private readonly kept = new Kept<Shore | null>(SQUARES_KEPT);
  private shoreStyle: ShoreStyle = { block: 2, sand: null };

  constructor(private readonly sheet: ShoreSheet) {}

  /** How the shores are drawn (ShoreStyle); the shores worked out so far forgotten when it changes. */
  get style(): ShoreStyle {
    return this.shoreStyle;
  }
  set style(style: ShoreStyle) {
    this.shoreStyle = style;
    this.kept.clear();
  }

  /**
   * Whether square `place` is drawn by its shore: water, a bank or a bridge, or soft ground with water beside it (with
   * `forest`, a wood or a hill counted as soft ground: ShoreStyle forest).
   */
  static drawn(place: Place, forest = false): boolean {
    const t = place.around[12];
    if (WATER.has(t) || isRiver(t) || (t >= 0x34 && t <= 0x37)) return true;
    if (!SOFT.has(t) && !(forest && FOREST.has(t))) return false;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const n = place.around[(2 + dy) * 5 + 2 + dx];
        if (WATER.has(n) || isRiver(n) || (n >= 0x34 && n <= 0x37)) return true;
      }
    return false;
  }

  /** Lay the shore of square `place` over `out` (N x N, the square as its tile draws it). */
  draw(out: Uint32Array, place: Place): void {
    const s = this.shore(place);
    if (!s) return;
    const sheet = this.sheet;
    const rolls = [0, sheet.roll(1), sheet.roll(2), sheet.roll(3)];
    // Each tick, every pixel of every shore in view: its colour worked in plain numbers, with nothing made per pixel
    // (a phone's collector would be kept busy with millions of them a second).
    const wet = (t: number, x: number, y: number): number => sheet.pixel(t, x, (y - rolls[t] + N * 4) % N);
    const { block, sand } = this.shoreStyle;
    // On the originals' grid, each block of sixteen is its top-left pixel's colour, laid over the whole block.
    const coarse = block === 4;
    for (let i = 0; i < N * N; i++) {
      if (coarse && (i & 3 || (i / N) & 3)) continue;
      const mode = s.mode[i];
      let v: number;
      if (s.sand[i] && sand) {
        const c = sand[s.sand[i] - 1];
        v = 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
      } else if (mode === OWN) {
        if (!s.shade[i]) continue;
        v = out[i];
      } else if (mode === GROUND) {
        v = sheet.pixel(s.from[i], s.lx[i], s.ly[i]);
      } else if (s.from[i] >= 0) {
        v = wet(s.from[i], s.lx[i], s.ly[i]);
      } else v = -1;
      let r: number, g: number, b: number;
      if (v !== -1) {
        r = v & 0xff;
        g = (v >> 8) & 0xff;
        b = (v >> 16) & 0xff;
      } else {
        // The sea: shallow, medium and deep blended by depth (on the originals' grid, the deep or the medium whole); the
        // ripples' light dimmed in broad patches.
        const d = coarse ? s.depth[i] / 127 : s.depth[i] / 127.5;
        const x = s.lx[i];
        const y = s.ly[i];
        const p = d < 1 ? wet(3, x, y) : wet(2, x, y);
        const q = d < 1 ? wet(2, x, y) : wet(1, x, y);
        const k = d < 1 ? d : d - 1;
        r = (p & 0xff) + ((q & 0xff) - (p & 0xff)) * k;
        g = ((p >> 8) & 0xff) + (((q >> 8) & 0xff) - ((p >> 8) & 0xff)) * k;
        b = ((p >> 16) & 0xff) + (((q >> 16) & 0xff) - ((p >> 16) & 0xff)) * k;
        const light = Math.max(0, (r + g + b) / 3 - 70) / 120;
        const dim = 1 - light * (1 - s.glint[i] / 255);
        r *= dim;
        g *= dim;
        b *= dim;
      }
      if (mode === WET) {
        if (s.shelf[i]) {
          const t = s.shelf[i] / 255;
          r += (PALE[0] - r) * t;
          g += (PALE[1] - g) * t;
          b += (PALE[2] - b) * t;
        }
        if (s.mark[i]) {
          const c = s.mark[i] === 1 ? SAND : LINE;
          const t = s.markA[i] / 255;
          r += (c[0] - r) * t;
          g += (c[1] - g) * t;
          b += (c[2] - b) * t;
        }
      }
      if (s.shade[i] && !s.sand[i]) {
        const t = s.shade[i] / 255;
        r += (DAMP[0] - r) * t;
        g += (DAMP[1] - g) * t;
        b += (DAMP[2] - b) * t;
      }
      const c = (0xff000000 | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
      if (!coarse) out[i] = c;
      else for (let k = 0; k < 16; k++) out[i + (k >> 2) * N + (k & 3)] = c;
    }
  }

  /** Square `place`'s shore worked out now, if it has one, to be kept for when it is drawn (StandardArt.warm). */
  prepare(place: Place): void {
    if (Shores.drawn(place, this.shoreStyle.forest)) this.shore(place);
  }

  private shore(place: Place): Shore | null {
    const key = `${place.map}:${place.x},${place.y}:${place.around.join(',')}`;
    let s = this.kept.get(key);
    if (s === undefined) {
      s = this.work(place);
      this.kept.set(key, s);
    }
    return s;
  }

  /** Work out square `place`'s shore. */
  private work(place: Place): Shore | null {
    const sheet = this.sheet;
    const { block, sand, forest, grassBanks } = this.shoreStyle;
    const coarse = block === 4;
    /** Ground that gives and takes at the shore: the soft, and with the style's forest, the woods and the hills. */
    const gives = (t: number): boolean => SOFT.has(t) || (!!forest && FOREST.has(t));
    /**
     * A ground carried across the water's edge: on the originals' grid, a path or a dirt edge is the grass it lies on;
     * a wood or a hill, the grass it stands in.
     */
    const carried = (t: number): number => ((coarse && ROADS.has(t)) || FOREST.has(t) ? 0x05 : (BARE[t] ?? t));
    const around = place.around;
    const sq = (sx: number, sy: number): number => around[(sy + 2) * 5 + sx + 2];
    /** What is at pixel (px, py) (from the square's top-left) before the wander: water, soft land or hard land. */
    const base = (px: number, py: number): number => {
      const sx = Math.floor(px / N);
      const sy = Math.floor(py / N);
      const t = sq(sx, sy);
      if (WATER.has(t)) return IS_WATER;
      const lx = px - sx * N;
      const ly = py - sy * N;
      const land = sheet.land(BRIDGED[t] ?? t, lx, ly);
      if (land !== undefined) return land ? IS_SOFT : IS_WATER;
      return gives(t) ? IS_SOFT : IS_HARD;
    };
    // The world's pixels, for the noises, which differ in the Underworld.
    const ox0 = place.x * N;
    const oy0 = place.y * N;
    const seed = place.map * 1000;
    // Open sea, no land within reach: only its depth and its glint.
    let open = true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!WATER.has(sq(dx, dy))) open = false;
    // How far each pixel's looks are taken from, sampled coarsely.
    const wa = noise(seed + 11, 40);
    const wb = noise(seed + 12, 40);
    const wc = noise(seed + 13, 14);
    const wd = noise(seed + 14, 14);
    const gx = new Float32Array(G * G);
    const gy = new Float32Array(G * G);
    if (!open)
      for (let j = 0; j < G; j++)
        for (let i = 0; i < G; i++) {
          const wx = ox0 - M + i * STEP;
          const wy = oy0 - M + j * STEP;
          gx[j * G + i] = ((wa(wx, wy) - 0.5) * 1.2 + (wc(wx, wy) - 0.5) * 0.4) * WANDER;
          gy[j * G + i] = ((wb(wx, wy) - 0.5) * 1.2 + (wd(wx, wy) - 0.5) * 0.4) * WANDER;
        }
    const wander = (g: Float32Array, x: number, y: number): number => {
      const i = Math.floor(x / STEP);
      const j = Math.floor(y / STEP);
      const u = x / STEP - i;
      const v = y / STEP - j;
      return (g[j * G + i] * (1 - u) + g[j * G + i + 1] * u) * (1 - v) + (g[(j + 1) * G + i] * (1 - u) + g[(j + 1) * G + i + 1] * u) * v;
    };
    const kind = new Uint8Array(E * E); // 1 water
    const soft = new Uint8Array(E * E); // 0 soft ground, 1 anything else (water, or hard land: a wall, a street)
    const src = new Int16Array(E * E * 2); // where each pixel takes its looks from
    // Settled a block of four at a time, at its top-left: the block moved whole, by whole blocks, so it shows a block
    // of where it is taken from. (Worked out once for the four, where it was for each.)
    for (let by = 0; by < E; by += 2)
      for (let bx = 0; bx < E; bx += 2) {
        const qx = bx - M;
        const qy = by - M;
        const here = open ? IS_WATER : base(qx, qy);
        let k = here;
        let mx = 0;
        let my = 0;
        if (here !== IS_HARD && !open) {
          const dx = 2 * Math.round(wander(gx, bx, by) / 2);
          const dy = 2 * Math.round(wander(gy, bx, by) / 2);
          const there = base(qx + dx, qy + dy);
          // Water takes soft ground and soft ground takes water; hard land neither gives nor takes.
          if (there !== IS_HARD && there !== here) [k, mx, my] = [there, dx, dy];
        }
        const isWater = k === IS_WATER ? 1 : 0;
        const notSoft = k === IS_SOFT ? 0 : 1;
        for (let y = by; y < by + 2; y++)
          for (let x = bx; x < bx + 2; x++) {
            const e = y * E + x;
            kind[e] = isWater;
            soft[e] = notSoft;
            src[e * 2] = x - M + mx;
            src[e * 2 + 1] = y - M + my;
          }
      }
    const far = new Float32Array(E * E).fill(R);
    // The shallows and the lines on the water follow a natural shore only: water against a wall, a quay or a street
    // is left plain, as a built edge is straight and the lines along it would frame each square.
    const toLand = open ? far : chamfer(soft, 0);
    const toWater = open ? far : chamfer(kind, 1);

    const groundOf = (sx: number, sy: number): number => {
      const votes = new Map<number, number>();
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const n = sq(sx + dx, sy + dy);
          if (!GROUNDS.has(n) || (grassBanks && n === DESERT)) continue;
          const b = BARE[n] ?? n;
          votes.set(b, (votes.get(b) ?? 0) + (dx && dy ? 1 : 2));
        }
      let best = 0x05;
      let most = 0;
      for (const [t, n] of votes) if (n > most) [best, most] = [t, n];
      return best;
    };
    // A bank's land at (px, py): the ground of the land square nearest it round the bank at (sx, sy), so each side
    // of the bank goes on as the ground beside it does - else the ground most of them show.
    const groundNear = (sx: number, sy: number, px: number, py: number): number => {
      let best = -1;
      let near = Infinity;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const n = sq(sx + dx, sy + dy);
          if (!gives(n) || (grassBanks && n === DESERT)) continue;
          const x0 = (sx + dx) * N;
          const y0 = (sy + dy) * N;
          const ex = Math.max(x0 - px, 0, px - (x0 + N));
          const ey = Math.max(y0 - py, 0, py - (y0 + N));
          const d = ex * ex + ey * ey;
          if (d < near) [best, near] = [n, d];
        }
      return best < 0 ? groundOf(sx, sy) : carried(best);
    };
    const depthOf = (sx: number, sy: number): number => {
      const t = sq(sx, sy);
      return t === 0x01 ? 2 : t === 0x02 ? 1 : 0;
    };
    const ease = (t: number): number => t * t * (3 - 2 * t);
    /** The sea's depth at a pixel, blended between the squares' centres. */
    const depthAt = (px: number, py: number): number => {
      const fx = px / N - 0.5;
      const fy = py / N - 0.5;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const u = ease(fx - i);
      const v = ease(fy - j);
      return (depthOf(i, j) * (1 - u) + depthOf(i + 1, j) * u) * (1 - v) + (depthOf(i, j + 1) * (1 - u) + depthOf(i + 1, j + 1) * u) * v;
    };
    // On the originals' grid, a depth between the medium and the deep is the deep where it lies further toward the deep
    // than the world's noise there, else the medium: so the deep comes in patches of whole ripples, wandering, not the
    // two ripples ghosted (nor a lattice of broken ones, as a fixed dither gives). The world's noise, so it stays put as
    // the ripples roll and the view glides, and squares side by side agree; kept off 0 and 1, so about a square's
    // middle there is its own water alone. Between the shallows and the medium, the depth is left as it is: their
    // blend is a soft glow, its ghosting faint, and shallows out at sea are patches of it.
    const cutA = noise(seed + 33, 24);
    const cutB = noise(seed + 34, 8);
    const whole = (depth: number, wx: number, wy: number): number => {
      if (depth < 1) return depth;
      const below = Math.floor(depth);
      const k = depth - below;
      if (k === 0) return below;
      const cut = Math.min(0.98, Math.max(0.02, 0.5 + (cutA(wx, wy) * 0.65 + cutB(wx, wy) * 0.35 - 0.5) * 1.8));
      return k > cut ? below + 1 : below;
    };
    const glint = noise(seed + 31, 90);
    const glint2 = noise(seed + 32, 36);
    const shelfW = noise(seed + 21, 30);
    const dampW = noise(seed + 22, 30);
    const wig = noise(seed + 25, 20);
    const brk = noise(seed + 26, 8);

    const s: Shore = {
      mode: new Uint8Array(N * N),
      from: new Int16Array(N * N),
      lx: new Uint8Array(N * N),
      ly: new Uint8Array(N * N),
      depth: new Uint8Array(N * N),
      glint: new Uint8Array(N * N),
      shelf: new Uint8Array(N * N),
      mark: new Uint8Array(N * N),
      markA: new Uint8Array(N * N),
      shade: new Uint8Array(N * N),
      sand: new Uint8Array(N * N),
    };
    // The lines on the water, [distance from the shore, strength, half their width]: on the originals' grid, fewer and
    // wider, so each is whole blocks.
    const lines = coarse
      ? [
          [4, 0.6, 2.1],
          [9, 0.3, 2.1],
        ]
      : [
          [2.5, 0.65, 1.1],
          [5.5, 0.4, 1.1],
          [9, 0.22, 1.1],
        ];
    const fringeW = noise(seed + 23, 30);
    const own = sq(0, 0);
    let any = false;
    // A block of four at a time: what is read at its top-left (its distances, its depth, the world's noises there) read
    // once for the four - each when first wanted, as it was for each pixel.
    const ml = lines.length;
    for (let by = 0; by < N; by += 2)
      for (let bx = 0; bx < N; bx += 2) {
        const b = (by + M) * E + bx + M;
        const wx = ox0 + bx;
        const wy = oy0 + by;
        let depthB = -1;
        let glintB = -1;
        let swB = -1;
        let stippleB = -1;
        let wigB = -1;
        let brkB: number[] | null = null;
        let fringeB = -1;
        let speckB = -1;
        let sandB = -1;
        let dampB = -1;
        for (let y = by; y < by + 2; y++)
          for (let x = bx; x < bx + 2; x++) {
            const e = (y + M) * E + x + M;
            const i = y * N + x;
            const px = src[e * 2];
            const py = src[e * 2 + 1];
            const fsx = Math.floor(px / N);
            const fsy = Math.floor(py / N);
            const ft = sq(fsx, fsy);
            const lx = px - fsx * N;
            const ly = py - fsy * N;
            if (kind[e]) {
              any = true;
              s.mode[i] = WET;
              s.lx[i] = lx;
              s.ly[i] = ly;
              const river = isRiver(ft);
              s.from[i] = river ? RIVER_WATER : -1;
              if (!river) {
                if (depthB < 0) {
                  // Both the depth and its cut where the block is taken from, so it shows a block of there.
                  const d = depthAt(src[b * 2], src[b * 2 + 1]);
                  depthB = coarse ? Math.round(whole(d, ox0 + src[b * 2], oy0 + src[b * 2 + 1]) * 127) : Math.round(d * 127.5);
                }
                s.depth[i] = depthB;
                // The sea's light dimmed in broad patches, out in the world; a town's or an arena's water is left as it
                // is, so it meets the squares of water drawn as tiles (a moat's corners) without a seam.
                if (glintB < 0)
                  glintB = place.map > 1 ? 255 : Math.round((0.55 + 0.45 * (glint(wx, wy) * 0.6 + glint2(wx, wy) * 0.4)) * 255);
                s.glint[i] = glintB;
              }
              const d = toLand[b];
              if (d >= R) continue;
              if (swB < 0) swB = 3 + shelfW(wx, wy) * 8;
              const sw = swB;
              if (d < sw) s.shelf[i] = Math.round(0.5 * (1 - d / sw) ** 0.8 * 255);
              if (river && groundOf(fsx, fsy) === SWAMP) {
                // The swamp's rivers: a stipple of sand on the bottom, thick at the shore, thinning out.
                const t = d / (sw + 2);
                if (t < 1) {
                  if (stippleB < 0) stippleB = hash(wx, wy, 77);
                  if (stippleB < 0.32 * (1 - t) ** 1.5) [s.mark[i], s.markA[i]] = [1, 191];
                }
              } else {
                // Everywhere else, lines following the shore, wandering and broken, fading out.
                if (wigB < 0) wigB = wig(wx, wy);
                const dd = d + (wigB - 0.5) * 3.6;
                for (let n = 0; n < ml; n++) {
                  const [k, a, w] = lines[n];
                  if (Math.abs(dd - k) < w) {
                    brkB ??= lines.map(([kk]) => brk(wx + kk * 13, wy));
                    if (brkB[n] > 0.3) {
                      [s.mark[i], s.markA[i]] = [2, Math.round(a * 255)];
                      break;
                    }
                  }
                }
              }
            } else {
              // The square's own ground where it is still its own; anywhere else, the ground it comes from (a bank's
              // land is the ground round it).
              if (fsx === 0 && fsy === 0 && gives(own)) s.mode[i] = OWN;
              else {
                any = true;
                s.mode[i] = GROUND;
                s.from[i] = gives(ft) ? carried(ft) : groundNear(fsx, fsy, px, py);
                s.lx[i] = x;
                s.ly[i] = y;
              }
              const d = toWater[b];
              // The sand fringe on the grass: specks thick at the waterline, thinning inland over two or three of the
              // originals' pixels.
              const ground = s.mode[i] === OWN ? own : s.from[i];
              if (sand && GRASSY.has(ground)) {
                if (fringeB < 0) fringeB = 7 + fringeW(wx, wy) * 4;
                const w = fringeB;
                if (d < w) {
                  if (speckB < 0) speckB = hash(wx, wy, 91);
                  if (speckB < 0.75 * (1 - d / w) ** 1.1) {
                    if (sandB < 0) sandB = 1 + Math.floor(hash(wx, wy, 92) * sand.length);
                    s.sand[i] = sandB;
                    any = true;
                  }
                }
              }
              if (d < 5 && dampB < 0) dampB = 1.5 + dampW(wx, wy) * 3.5;
              const dd = d < 5 ? dampB : 0;
              if (d < dd) {
                s.shade[i] = Math.round(0.42 * (1 - d / dd) * 255);
                any = true;
              }
            }
          }
      }
    return any ? s : null;
  }
}

/** Distances (pixels, up to R) from each pixel to the nearest where `kind` is `to`: a 5-7-11 chamfer, two passes. */
function chamfer(kind: Uint8Array, to: number): Float32Array {
  const INF = 1e6;
  const d = new Float32Array(E * E);
  for (let i = 0; i < E * E; i++) d[i] = kind[i] === to ? 0 : INF;
  // The steps already passed and their weights - 5 across, 7 diagonally, 11 a knight's move - written out (the pixels
  // two from the edge are left be: the margin is wider than any distance kept).
  const step = (v: number, c: number): number => (c < v ? c : v);
  for (let y = 2; y < E - 2; y++)
    for (let x = 2; x < E - 2; x++) {
      const i = y * E + x;
      let v = d[i];
      v = step(v, d[i - 1] + 5);
      v = step(v, d[i - E] + 5);
      v = step(v, d[i - E - 1] + 7);
      v = step(v, d[i - E + 1] + 7);
      v = step(v, d[i - E - 2] + 11);
      v = step(v, d[i - 2 * E - 1] + 11);
      v = step(v, d[i - 2 * E + 1] + 11);
      v = step(v, d[i - E + 2] + 11);
      d[i] = v;
    }
  for (let y = E - 3; y >= 2; y--)
    for (let x = E - 3; x >= 2; x--) {
      const i = y * E + x;
      let v = d[i];
      v = step(v, d[i + 1] + 5);
      v = step(v, d[i + E] + 5);
      v = step(v, d[i + E + 1] + 7);
      v = step(v, d[i + E - 1] + 7);
      v = step(v, d[i + E + 2] + 11);
      v = step(v, d[i + 2 * E + 1] + 11);
      v = step(v, d[i + 2 * E - 1] + 11);
      v = step(v, d[i + E - 2] + 11);
      d[i] = v;
    }
  for (let i = 0; i < E * E; i++) d[i] = Math.min(R, d[i] / 5);
  return d;
}
