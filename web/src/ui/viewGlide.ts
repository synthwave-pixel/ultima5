/**
 * viewGlide.ts
 *
 * Smooth motion (Settings, the Modern look; the ultima3 port's): the map slides under the party, and whoever walks
 * glides from their square to the next (glide.ts says how far behind each is drawn). The game draws its view as ever,
 * square by square (world.ts drawView); this keeps a copy of each view as drawn, with each walker's square drawn bare
 * of them, and while anything is on its way lays the view over the picture shown, glided - the colour page itself
 * untouched, so whatever the game draws over the view next is there as soon as the glide is done (or at once: the
 * screen settles the glide when anything else is drawn over the view).
 *
 * In layers, so that a figure between two squares is over both: every square's ground (a walker's square bare of
 * them, the squares that slid out of view kept from the views before), then the party's followers, the party, and
 * whoever walks. A figure is its square as drawn less its square bare: so a companion's colours, a fight's marks on
 * them and their tint go with them. Less only the ground round it, though (figureMask): a pixel of the figure that
 * happens to match its ground there - a black outline on black ground - is the figure's still. Where the tile art
 * draws every tile as a whole square (the PC EGA, Apple and C64 tiles, black round their figures), the figure is its
 * whole square, as it is at rest (issue #17).
 */

import type { ViewDrawn } from '../game/io.ts';
import { CELL } from './standardArt.ts';
import { Glide, GLIDE_SLACK_MS, type Point } from './glide.ts';
import { HI, HI_WIDTH, TILE_X, TILE_Y, type Framebuffer } from './framebuffer.ts';

/** The view's side in squares, and in the colour page's pixels. */
const SIDE = 11;
const SPAN = SIDE * CELL;
/** The view's top left on the colour page. */
const LEFT = TILE_X * HI;
const TOP = TILE_Y * HI;
/** The colour page drawn on for a walker's square bare of them (Framebuffer.pages): the third, kept for it. */
export const BARE_PAGE = 2;
/** How far beyond the view a square slid out of it is kept for the next glide to show, in squares. */
const RING = 2;

/**
 * A view as drawn: what it said of its squares, its picture - without a fight's marks, which are not shown while
 * anything moves - and each walker's square bare of them.
 */
interface Shot {
  view: ViewDrawn;
  picture: Uint32Array;
  bare: Map<number, Uint32Array>;
  /** Each walker's figure in their square (figureMask), by square; null where it is the whole square. */
  figures: Map<number, Uint8Array | null>;
}

const STILL: Point = { x: 0, y: 0 };

export class ViewGlide {
  private readonly glide = new Glide();
  /** The view last drawn, and the one the glide last took. */
  private latest: Shot | null = null;
  private glided: Shot | null = null;
  /** The view drawn before the last: the newest picture of where the view stood, to keep the edge sliding away from. */
  private previous: Shot | null = null;
  /** Squares slid out of view, by their place on the map ("x,y"): their picture, for the edge that slides away. */
  private ring = new Map<string, Uint32Array>();
  /** The view being drawn as it was before a fight's marks (`marks`), for the view about to be drawn. */
  private unmarked: Uint32Array | null = null;

  constructor(
    private readonly fb: Framebuffer,
    /** Max input's pace (holds.ts): a held walk glides on from square to square, the glide as long as a repeat. */
    private readonly pace: () => number,
  ) {}

  /**
   * The view's squares drawn on page `page`, a fight's marks to come - the box round whoever's turn it is, the foe a
   * snap attack would strike: kept without them, for they are not shown while anything moves. They come with the
   * picture at rest. (The box lies over the squares round its member too: glided, it would go off in pieces with one
   * walking beside them.)
   */
  marks(page: number): void {
    this.unmarked = this.copy(page);
  }

  /** A view drawn on the colour page `page`: kept, to glide to. */
  drawn(view: ViewDrawn, page: number): void {
    const unmarked = this.unmarked;
    this.unmarked = null;
    if (view.covered) return this.off();
    const picture = unmarked ?? this.copy(page);
    const bare = new Map<number, Uint32Array>();
    const fb = this.fb;
    const was = fb.page;
    fb.page = BARE_PAGE;
    try {
      this.drawBare(view, bare);
    } finally {
      fb.page = was;
    }
    const whole = this.fb.art.wholeSquares === true;
    const alone = whole ? new Map<number, Uint8Array>() : this.drawAlone(view);
    const figures = new Map<number, Uint8Array | null>();
    for (const [i, ground] of bare)
      figures.set(i, whole ? null : (alone.get(i) ?? figureMask(cut(picture, i % SIDE, Math.floor(i / SIDE)), ground)));
    this.previous = this.latest;
    this.latest = { view, picture, bare, figures };
  }

  /** The view's square of the colour page `page`. */
  private copy(page: number): Uint32Array {
    const from = this.fb.hi[page];
    const picture = new Uint32Array(SPAN * SPAN);
    for (let r = 0; r < SPAN; r++) picture.set(from.subarray((TOP + r) * HI_WIDTH + LEFT, (TOP + r) * HI_WIDTH + LEFT + SPAN), r * SPAN);
    return picture;
  }

  /**
   * Each walker's figure, where the art can draw one alone (TileArt.figureOnly): drawn again on the bare page on
   * nothing, its pixels those drawn - so a figure's black outline is its own though the ground beside it is black
   * too, as the X68000's figures meet their ground (#83), which figureMask, going by colour alone, would cut out.
   */
  private drawAlone(view: ViewDrawn): Map<number, Uint8Array> {
    const out = new Map<number, Uint8Array>();
    const fb = this.fb;
    const art = fb.art;
    if (!('figureOnly' in art)) return out;
    const was = fb.page;
    fb.page = BARE_PAGE;
    art.figureOnly = true;
    try {
      view.cells.forEach((c, i) => {
        if (!c?.bare || !c.figure) return;
        const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
        const page = fb.hi[BARE_PAGE];
        for (let r = 0; r < CELL; r++)
          page.fill(0, (TOP + y * CELL + r) * HI_WIDTH + LEFT + x * CELL, (TOP + y * CELL + r) * HI_WIDTH + LEFT + x * CELL + CELL);
        c.figure();
        const mask = new Uint8Array(CELL * CELL);
        for (let r = 0; r < CELL; r++)
          for (let k = 0; k < CELL; k++) mask[r * CELL + k] = page[(TOP + y * CELL + r) * HI_WIDTH + LEFT + x * CELL + k] >>> 24 ? 1 : 0;
        out.set(i, mask);
      });
    } finally {
      art.figureOnly = false;
      fb.page = was;
    }
    return out;
  }

  /** Each walker's square of `view` drawn bare of them, on the bare page, and kept. */
  private drawBare(view: ViewDrawn, bare: Map<number, Uint32Array>): void {
    const fb = this.fb;
    view.cells.forEach((c, i) => {
      if (!c?.bare) return;
      const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
      if ('draw' in c.bare) c.bare.draw();
      else fb.tile(c.bare.tile, TILE_X + x * 16, TILE_Y + y * 16, undefined, c.bare.ground, c.bare.place);
      const block = new Uint32Array(CELL * CELL);
      const page = fb.hi[BARE_PAGE];
      for (let r = 0; r < CELL; r++) {
        const at = (TOP + y * CELL + r) * HI_WIDTH + LEFT + x * CELL;
        block.set(page.subarray(at, at + CELL), r * CELL);
      }
      bare.set(i, block);
    });
  }

  /** No view to glide (another look, Smooth motion off, a dungeon's view, a box over the map): the next starts still. */
  off(): void {
    this.latest = this.glided = this.previous = null;
    this.ring.clear();
    this.glide.reset();
  }

  /** Something else drawn over the view: the glide stops where it is going, the colour page shown as it is. */
  settle(): void {
    if (this.latest) this.glided = this.latest;
    this.glide.reset();
  }

  /** At frame `now`: the newest view taken, if it is new; whether anything is on its way, to be shown glided. */
  moving(now: number): boolean {
    const shot = this.latest;
    if (!shot) return false;
    // The view drawn again where it stands (the water's tick, the figures' frames) waits while the edge sliding away is
    // shown: that edge is kept from the view before, its water a tick behind the new, in stripes beside it.
    const held = this.glided !== null && sameSpot(shot, this.glided) && this.ring.size > 0 && this.glide.moving(now);
    if (shot !== this.glided && !held) this.take(shot, now);
    return this.glide.moving(now);
  }

  /** The view glided at `now`, over `out` (a colour page's worth, as the screen shows it). */
  paint(now: number, out: Uint32Array): void {
    const shot = this.glided;
    if (!shot) return;
    const { view } = shot;
    const lag = (id: string | undefined): Point => (id === undefined ? STILL : this.glide.lag(id, now));
    const camera = view.origin ? lag('camera') : STILL;
    for (let r = 0; r < SPAN; r++) out.fill(0xff000000, (TOP + r) * HI_WIDTH + LEFT, (TOP + r) * HI_WIDTH + LEFT + SPAN);
    /** Square (x, y) of the view, `by` squares from it, in the view's own pixels: whole ones, so squares stay butted. */
    const at = (x: number, y: number, by: Point = STILL): [number, number] => [
      Math.round((x + by.x - camera.x) * CELL),
      Math.round((y + by.y - camera.y) * CELL),
    ];
    const cellOf = (i: number): [number, number] => [i % SIDE, Math.floor(i / SIDE)];
    // The ground: each square as drawn, or bare of whoever stands there.
    for (let i = 0; i < SIDE * SIDE; i++) {
      const [x, y] = cellOf(i);
      const bare = shot.bare.get(i);
      if (bare) blit(out, bare, CELL, 0, 0, ...at(x, y));
      else blit(out, shot.picture, SPAN, x * CELL, y * CELL, ...at(x, y));
    }
    // The squares slid out of view, at their places beside it.
    if (view.origin)
      for (const [key, block] of this.ring) {
        const [mx, my] = key.split(',').map(Number);
        blit(out, block, CELL, 0, 0, ...at(near(mx - view.origin.x, view.wrap), near(my - view.origin.y, view.wrap)));
      }
    // Then the figures, each its square as drawn less its square bare: the followers, the party, whoever walks.
    const figures = (which: (c: NonNullable<ViewDrawn['cells'][number]>) => string | undefined): void =>
      view.cells.forEach((c, i) => {
        const id = c && which(c);
        const figure = shot.figures.get(i);
        if (!id || figure === undefined) return;
        const [x, y] = cellOf(i);
        blit(out, shot.picture, SPAN, x * CELL, y * CELL, ...at(x, y, id === 'party' ? camera : lag(id)), figure ?? undefined);
      });
    figures((c) => c.follower);
    figures((c) => (c.party ? 'party' : undefined));
    figures((c) => c.mover);
  }

  /** A new view: where everything in it stands handed to the glide, and the squares that left the view kept. */
  private take(shot: Shot, now: number): void {
    const { view } = shot;
    const was = this.glided;
    this.glided = shot;
    const sameScene = was !== null && was.view.scene === view.scene && was.view.origin !== null && view.origin !== null;
    // A level that wraps within the view and the ring round it (the dungeon's, 8 squares shown 11 wide) has a place
    // in the view twice: kept by its place, a square slid out on one side was shown at the other's, from across the
    // view - squares the map shows black (issue #44). There nothing slid out is kept: the edge goes as it was drawn.
    const keeps = sameScene && (view.wrap === 0 || view.wrap >= SIDE + 2 * RING);
    if (!keeps) this.ring.clear();
    const o = view.origin;
    const place = (x: number, y: number): Point => (o ? { x: wrapped(o.x + x, view.wrap), y: wrapped(o.y + y, view.wrap) } : { x, y });
    if (keeps && was && was.view.origin && o) {
      // What the last view showed that this one does not: kept, for the edge that slides away - from the newest picture
      // of it, a tick the glide held (moving) included, so the edge's water is the new view's.
      const from = this.previous && this.previous !== shot && sameSpot(this.previous, was) ? this.previous : was;
      const wo = was.view.origin;
      for (let i = 0; i < SIDE * SIDE; i++) {
        const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
        const [mx, my] = [wrapped(wo.x + x, view.wrap), wrapped(wo.y + y, view.wrap)];
        const [rx, ry] = [near(mx - o.x, view.wrap), near(my - o.y, view.wrap)];
        if (rx >= 0 && rx < SIDE && ry >= 0 && ry < SIDE) continue;
        const block = from.bare.get(i) ?? cut(from.picture, x, y);
        this.ring.set(`${mx},${my}`, block);
      }
      for (const key of [...this.ring.keys()]) {
        const [mx, my] = key.split(',').map(Number);
        const [rx, ry] = [near(mx - o.x, view.wrap), near(my - o.y, view.wrap)];
        const inside = rx >= 0 && rx < SIDE && ry >= 0 && ry < SIDE;
        if (inside || rx < -RING || ry < -RING || rx >= SIDE + RING || ry >= SIDE + RING) this.ring.delete(key);
      }
    }
    const places = new Map<string, Point>();
    if (o) places.set('camera', { x: o.x, y: o.y });
    view.cells.forEach((c, i) => {
      const id = c?.mover ?? c?.follower;
      if (id !== undefined) places.set(id, place(i % SIDE, Math.floor(i / SIDE)));
    });
    this.glide.longest = this.pace() + GLIDE_SLACK_MS;
    this.glide.update(view.scene, places, view.wrap, now);
  }
}

/** Whether two views stand at the same place in the same scene: one drawn again where the other was. */
const sameSpot = (a: Shot, b: Shot): boolean =>
  a.view.scene === b.view.scene &&
  a.view.origin !== null &&
  b.view.origin !== null &&
  a.view.origin.x === b.view.origin.x &&
  a.view.origin.y === b.view.origin.y;

/** `n` on a map `wrap` squares round (0: none), as a place on it. */
const wrapped = (n: number, wrap: number): number => (wrap > 0 ? ((n % wrap) + wrap) % wrap : n);

/** A difference `d` the short way round a map `wrap` squares round (0: none). */
const near = (d: number, wrap: number): number => (wrap > 0 ? ((((d + wrap / 2) % wrap) + wrap) % wrap) - wrap / 2 : d);

/** Square (x, y) of a view's picture, on its own. */
function cut(picture: Uint32Array, x: number, y: number): Uint32Array {
  const block = new Uint32Array(CELL * CELL);
  for (let r = 0; r < CELL; r++)
    block.set(picture.subarray((y * CELL + r) * SPAN + x * CELL, (y * CELL + r) * SPAN + x * CELL + CELL), r * CELL);
  return block;
}

/**
 * Which pixels of a walker's `square` are their figure (1), and not the ground round it (0): every pixel where the
 * square differs from its `bare` ground, and of those where it matches, all but the ones joined to the square's edge
 * through matching pixels - the ground round the figure. So a figure's pixel that matches the ground beneath it (a
 * black outline, a black eye, on black ground) is the figure's, enclosed by it, as the Apple II art finds a figure's
 * ground (appleArt.ts).
 */
export function figureMask(square: Uint32Array, bare: Uint32Array): Uint8Array {
  const mask = new Uint8Array(CELL * CELL).fill(1);
  const todo: number[] = [];
  const reach = (k: number): void => {
    if (mask[k] && square[k] === bare[k]) {
      mask[k] = 0;
      todo.push(k);
    }
  };
  for (let i = 0; i < CELL; i++) {
    reach(i);
    reach((CELL - 1) * CELL + i);
    reach(i * CELL);
    reach(i * CELL + CELL - 1);
  }
  while (todo.length > 0) {
    const k = todo.pop() as number;
    const [r, c] = [Math.floor(k / CELL), k % CELL];
    if (r > 0) reach(k - CELL);
    if (r < CELL - 1) reach(k + CELL);
    if (c > 0) reach(k - 1);
    if (c < CELL - 1) reach(k + 1);
  }
  return mask;
}

/**
 * A square of `src` (`stride` wide, from (sx, sy)) onto the view at (dx, dy) of its own pixels, cut to the view; with
 * `mask` (figureMask), only the figure's pixels.
 */
function blit(out: Uint32Array, src: Uint32Array, stride: number, sx: number, sy: number, dx: number, dy: number, mask?: Uint8Array): void {
  const c0 = Math.max(0, -dx);
  const c1 = Math.min(CELL, SPAN - dx);
  if (c0 >= c1) return;
  for (let r = Math.max(0, -dy); r < Math.min(CELL, SPAN - dy); r++) {
    const s = (sy + r) * stride + sx;
    const o = (TOP + dy + r) * HI_WIDTH + LEFT + dx;
    if (!mask) {
      out.set(src.subarray(s + c0, s + c1), o + c0);
      continue;
    }
    for (let c = c0; c < c1; c++) if (mask[r * CELL + c]) out[o + c] = src[s + c];
  }
}
