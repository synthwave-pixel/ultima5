/**
 * figureArt.ts
 *
 * The shared figures' art (game/figures.ts, the figures with an `art` key): each four walking frames, sixteen by
 * sixteen EGA colours, and each frame's mask of its regions for the mirror to dress it by (avatarRegions.ts addMask's
 * form). Copied whole between the games' repositories, as game/figures.ts is; each game puts the frames in cells of
 * its own (appearance.ts placeFigures).
 *
 * Both games still need the player's own copy, so the repositories ship only pixels drawn for the port. What starts
 * from one of Ultima V's figures is made here at load, from the Ultima V tiles the game has (`tiles`, by Ultima V's
 * numbers):
 *  - the druid, from the bard: his lute taken away, his hat a hood, his legs closed in a robe to the ankle, its hem the
 *    trim, and a staff with a snake about it in his right hand;
 *  - the tinker, the townsman (the shepherd) with a hammer, swung through his walk as the fighter swings his sword;
 *  - the paladin, the knight (Ultima V's fighter companions') with a plain shield, flat on top and pointed below, for
 *    the round one;
 *  - the ranger, the knight with a bow for the shield and no sword, turned to carry it in his right hand;
 *  - the dress's head, the townsman's, its hair darkened.
 * The gown, and the dress but for that head, are the port's own drawing, in the shared sheet (FIGURE_SHEET_FILE: the
 * Ultima IV port's tools/art/u4newTiles.ts draws it), their regions worked out from their colours (SHEET_REGIONS).
 */

import { FIGURES } from '../game/appearance.ts';
import { FIGURE_LIST } from '../game/figures.ts';
import { EGA_PALETTE } from '../data/ega.ts';
import { labels, type Region } from './avatarRegions.ts';
import { indices } from './originals.ts';

/**
 * The shared sheet (public/graphics): one row of sixteen-pixel cells, each figure's four walking frames in turn, in
 * FIGURE_SHEET's order; indexed EGA, clear where nothing is drawn.
 */
export const FIGURE_SHEET_FILE = 'figures.png';
/** The figures the sheet draws (their `art` keys), in its order. */
export const FIGURE_SHEET: readonly string[] = ['gown', 'dress'];

/** One figure's art: its four frames, each its 256 EGA colours and its mask (sixteen rows of sixteen). */
export type FigureFrames = readonly { px: Uint8Array; mask: string[] }[];

/** The EGA colour nearest (r, g, b). */
function nearest(r: number, g: number, b: number): number {
  let best = 0;
  let least = Infinity;
  EGA_PALETTE.forEach((c, i) => {
    const d = ((c >> 16) - r) ** 2 + (((c >> 8) & 0xff) - g) ** 2 + ((c & 0xff) - b) ** 2;
    if (d < least) [best, least] = [i, d];
  });
  return best;
}

/** The shared sheet (RGBA, `width` wide) read back: each figure's four frames by its `art` key, EGA colours, 0 clear. */
export function figureSheetFrom(rgba: Uint8Array, width: number): Map<string, Uint8Array[]> {
  const out = new Map<string, Uint8Array[]>();
  FIGURE_SHEET.forEach((key, n) => {
    const frames = [0, 1, 2, 3].map((k) => {
      const ox = (n * 4 + k) * 16;
      const px = new Uint8Array(256);
      for (let i = 0; i < 256; i++) {
        const o = ((i >> 4) * width + ox + (i & 15)) * 4;
        px[i] = ox + 16 > width || rgba[o + 3] < 128 ? 0 : nearest(rgba[o], rgba[o + 1], rgba[o + 2]);
      }
      return px;
    });
    if (frames.some((f) => f.some((v) => v))) out.set(key, frames);
  });
  return out;
}

// --- Regions by colour, for the sheet's figures ------------------------------------------------------------------

/** A box: x0, x1, y0, y1, inclusive. */
type Box = readonly [number, number, number, number];

/** A region's rule: `colours` are `region` within `box` (the whole square where none); the first a pixel meets is its. */
interface RegionRule {
  region: Exclude<Region, '.'>;
  colours: readonly number[];
  box?: Box;
}

/** The sheet's figures' regions by colour (as drawn so), by `art` key. A pixel no rule takes is as drawn. */
export const SHEET_REGIONS: Readonly<Record<string, readonly RegionRule[]>> = {
  // The gown: the long yellow hair, the face and hands, the gown, its gold bodice and hem the trim.
  gown: [
    { region: 'h', colours: [14], box: [0, 15, 0, 4] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [5, 13] },
    { region: 't', colours: [14] },
  ],
  // The dress: the dark hair, the face and arms, the blue dress, the white apron the trim; the shoes as drawn.
  dress: [
    { region: 'h', colours: [8], box: [0, 15, 0, 4] },
    { region: 's', colours: [6] },
    { region: 'm', colours: [1, 9] },
    { region: 't', colours: [15] },
  ],
};

const inside = (b: Box, x: number, y: number): boolean => x >= b[0] && x <= b[1] && y >= b[2] && y <= b[3];

/** The mask of `px` (256 EGA colours) by the sheet figure `key`'s rules: a region's letter, `.` as drawn, a space clear. */
export function sheetMask(px: Uint8Array, key: string): string[] {
  const rules = SHEET_REGIONS[key] ?? [];
  const at = (i: number): string => {
    const c = px[i];
    if (c === 0) return ' ';
    const r = rules.find((r) => r.colours.includes(c) && (!r.box || inside(r.box, i & 15, i >> 4)));
    return r?.region ?? '.';
  };
  return Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => at(y * 16 + x)).join(''));
}

// --- What is made from Ultima V's figures ------------------------------------------------------------------------

/** A frame being made: its EGA colours and its regions, a pair to a pixel. */
interface Frame {
  px: Uint8Array;
  lab: Region[];
}

/** EGA colours by letter: a space in a sprite leaves the pixel be. */
const EGA = '.bgcrmnlpBGCRMyw';
const [GREEN, LIGHT_GREEN, YELLOW] = [2, 10, 14];
const at = (ch: string): number => EGA.indexOf(ch);

/**
 * `sprite` laid on `f` with its top left at (`x0`, `y0`), each pixel in its region (`region`, by colour); `under`, only
 * where `f` is see-through - behind what is drawn there.
 */
function stamp(f: Frame, sprite: readonly string[], x0: number, y0: number, region: (c: number) => Region, under = false): void {
  sprite.forEach((row, dy) =>
    [...row].forEach((ch, dx) => {
      const [x, y] = [x0 + dx, y0 + dy];
      if (ch === ' ' || x < 0 || x > 15 || y < 0 || y > 15) return;
      const i = y * 16 + x;
      if (under && f.px[i] !== 0) return;
      f.px[i] = at(ch);
      f.lab[i] = region(at(ch));
    }),
  );
}

/** `f` turned left to right. */
function mirror(f: Frame): void {
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 8; x++) {
      const [i, j] = [y * 16 + x, y * 16 + 15 - x];
      [f.px[i], f.px[j]] = [f.px[j], f.px[i]];
      [f.lab[i], f.lab[j]] = [f.lab[j], f.lab[i]];
    }
}

/** Every pixel of `f` in region `r` taken away (see-through). */
function clear(f: Frame, r: Region): void {
  f.lab.forEach((l, i) => {
    if (l === r && f.px[i] !== 0) [f.px[i], f.lab[i]] = [0, '.'];
  });
}

/** The paladin's shield: flat on top, pointed below, plain plate, lit from the left. */
const SHIELD = ['wwwwww', 'wlllll', 'wllllp', 'wllllp', 'wllllp', ' wllp ', ' wlpp ', '  pp  '];
/** Where it sits in each frame: the round one's place (the knight's walk takes it a pixel right in his second). */
const SHIELD_AT: readonly (readonly [number, number])[] = [
  [0, 4],
  [1, 4],
  [0, 4],
  [0, 4],
];

/** The ranger's bow, held out from the shoulder by its grip, its dark string toward him; the arm one sleeve wide. */
const BOW = ['  np  ', ' n p  ', ' n p  ', 'n  p  ', 'n  p  ', 'nnllll', 'n  p  ', 'n  p  ', ' n p  ', ' n p  ', '  np  '];
const BOW_AT: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 1],
  [0, 1],
  [0, 0],
];

/** The tinker's hammer, swung through his walk: held up, thrust forward, hanging down, rising. Sprite and top left. */
const HAMMER: readonly (readonly [readonly string[], number, number])[] = [
  [['lwl', 'ppp', ' n ', ' n ', ' n '], 12, 5],
  [[' w', 'nl', ' p'], 14, 9],
  [[' n ', ' n ', 'lwl', 'ppp'], 11, 11],
  [[' lw', ' pp', ' n ', 'n  '], 13, 6],
];

/**
 * The knight's sword, by frame, taken from the ranger: its blade, guard and pommel. In his second frame he carries it
 * across his body, over his belt: there the belt is drawn in its place (BELT).
 */
const SWORD: readonly (readonly (readonly [number, number])[])[] = [
  [
    [13, 0],
    [13, 1],
    [13, 2],
    [13, 3],
    [13, 4],
    [13, 5],
    [12, 6],
    [14, 6],
    [13, 9],
  ],
  [
    [11, 7],
    [11, 8],
    [11, 9],
    [12, 8],
    [13, 8],
    [14, 8],
  ],
  [
    [12, 10],
    [13, 10],
    [14, 10],
    [13, 11],
    [13, 12],
    [13, 13],
    [13, 14],
    [13, 15],
  ],
  [
    [15, 0],
    [15, 1],
    [14, 2],
    [14, 3],
    [13, 4],
    [13, 5],
    [12, 6],
    [11, 6],
    [13, 7],
    [12, 9],
  ],
];
const BELT: readonly (readonly [number, number])[] = [
  [7, 8],
  [8, 8],
  [9, 8],
  [10, 8],
];

/** The druid's staff (its middle column) and the snake wound about it, its head and red tongue at the top. */
const STAFF = [' Gg', ' GR', 'gn ', ' G ', ' ng', ' G ', 'gn ', ...Array<string>(9).fill(' n ')];

/**
 * The bard made a druid: his hat a hood of the robe's green; what he carries taken away, the hands that held it kept as
 * skin; the rest of his body the robe, his legs closed in it to the ankle, its hem the trim; the staff behind his right
 * hand.
 */
function druid(f: Frame): void {
  const { px, lab } = f;
  for (let i = 0; i < 256; i++) {
    const [x, y, c] = [i & 15, i >> 4, px[i]];
    if (c === 0) continue;
    if (lab[i] === 'g') [px[i], lab[i]] = [c === at('p') ? GREEN : LIGHT_GREEN, 'm'];
    else if (lab[i] !== '.') continue;
    else if (x < 5 || (x > 12 && y < 10)) [px[i], lab[i]] = c === at('n') ? [c, 's'] : [0, '.'];
    else if (y >= 3 && y <= 9) [px[i], lab[i]] = ['pnr'.includes(EGA[c]) ? GREEN : LIGHT_GREEN, 'm'];
  }
  for (let y = 10; y <= 14; y++) {
    const xs = [5, 6, 7, 8, 9, 10, 11, 12].filter((x) => px[y * 16 + x]);
    if (!xs.length) continue;
    const [lo, hi] = [xs[0], xs.at(-1)!];
    for (let x = lo; x <= hi; x++)
      [px[y * 16 + x], lab[y * 16 + x]] = y === 14 ? [YELLOW, 't'] : [x <= (lo + hi) >> 1 ? GREEN : LIGHT_GREEN, 'm'];
  }
  stamp(f, STAFF, 13, 0, () => '.', true);
}

/** Each figure made from one of Ultima V's: that figure (by name), and how its frame `k` is made over. */
const MADE: Readonly<Record<string, readonly [string, (f: Frame, k: number) => void]>> = {
  druid: ['Bard', druid],
  tinker: ['Shepherd', (f, k) => stamp(f, ...HAMMER[k], () => '.')],
  paladin: [
    'Knight',
    (f, k) => {
      clear(f, 't');
      stamp(f, SHIELD, ...SHIELD_AT[k], () => 't');
    },
  ],
  ranger: [
    'Knight',
    (f, k) => {
      clear(f, 't');
      for (const [x, y] of SWORD[k]) [f.px[y * 16 + x], f.lab[y * 16 + x]] = [0, '.'];
      if (k === 1) for (const [x, y] of BELT) [f.px[y * 16 + x], f.lab[y * 16 + x]] = [at('p'), 'm'];
      stamp(f, BOW, ...BOW_AT[k], (c) => (c === at('l') ? 'm' : '.'));
      mirror(f);
    },
  ],
};

/** The dress's head: the townsman's (the shepherd's), standing and striding, rows 0 to 4 of columns 6 to 10, hair dark. */
const HEAD = { from: 'Shepherd', rows: [0, 4], columns: [6, 10], dark: [at('y'), at('r')] } as const;

/** The first walking frame of Ultima V's figure `name` in its tiles. */
const ultimaV = (name: string): number => FIGURES.find((f) => f.name === name)!.base!;

/** `px` as a mask: its regions `lab`, a space where clear. */
const maskOf = (px: Uint8Array, lab: readonly Region[]): string[] =>
  Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => (px[y * 16 + x] ? lab[y * 16 + x] : ' ')).join(''));

/** Figure `key`'s four frames made from Ultima V's figure in `tiles` (Ultima V's numbers), with their masks. */
function made(tiles: Uint8Array, key: string): FigureFrames {
  const [from, makeOver] = MADE[key];
  const base = ultimaV(from);
  return [0, 1, 2, 3].map((k) => {
    const f: Frame = { px: indices(tiles, base + k), lab: labels(tiles, base, k) };
    makeOver(f, k);
    return { px: f.px, mask: maskOf(f.px, f.lab) };
  });
}

/** The dress's frame `k`: the sheet's drawing, the townsman's head under it, its hair darkened. */
function dressFrame(tiles: Uint8Array, drawn: Uint8Array, k: number): Uint8Array {
  const px = drawn.slice();
  const head = indices(tiles, ultimaV(HEAD.from) + (k & 1));
  for (let y = HEAD.rows[0]; y <= HEAD.rows[1]; y++)
    for (let x = HEAD.columns[0]; x <= HEAD.columns[1]; x++) {
      const i = y * 16 + x;
      const c = head[i];
      if (px[i] === 0 && c !== 0) px[i] = (HEAD.dark as readonly number[]).includes(c) ? at('p') : c;
    }
  return px;
}

/**
 * The shared figures' art, by `art` key (game/figures.ts): those made from Ultima V's figures in `tiles` (Ultima V's
 * TILES.16, packed, by its numbers) always; the sheet's (`sheet`, figureSheetFrom) where it has them.
 */
export function figureArt(tiles: Uint8Array, sheet: ReadonlyMap<string, readonly Uint8Array[]> | null): Map<string, FigureFrames> {
  const out = new Map<string, FigureFrames>();
  for (const { art } of FIGURE_LIST) {
    if (art === null) continue;
    if (MADE[art]) out.set(art, made(tiles, art));
    const drawn = sheet?.get(art);
    if (!drawn) continue;
    const frames = drawn.map((px, k) => (art === 'dress' ? dressFrame(tiles, px, k) : px.slice()));
    out.set(
      art,
      frames.map((px) => ({ px, mask: sheetMask(px, art) })),
    );
  }
  return out;
}
