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
 *  - the tinker, the townsman (the shepherd) with a hammer, swung through his walk as the paladin swings his sword;
 *  - the knight, the fighter (Ultima V's fighter companions') with a plain shield, flat on top and pointed below, for
 *    the round one;
 *  - the ranger, the fighter with a bow for the shield and no sword, turned to carry it in his right hand;
 *  - the robes, from the mage: his staff, hat and beard taken away, hair to the shoulders, arms at the sides.
 * Nothing of the art is shipped: every figure is made here.
 */

import { FIGURES } from '../game/appearance.ts';
import { FIGURE_LIST } from '../game/figures.ts';
import { labels, type Region } from './avatarRegions.ts';
import { indices } from './originals.ts';

/** One figure's art: its four frames, each its 256 EGA colours and its mask (sixteen rows of sixteen). */
export type FigureFrames = readonly { px: Uint8Array; mask: string[] }[];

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

/** The knight's shield: flat on top, pointed below, plain plate, lit from the left. */
const SHIELD = ['wwwwww', 'wlllll', 'wllllp', 'wllllp', 'wllllp', ' wllp ', ' wlpp ', '  pp  '];
/** Where it sits in each frame: the round one's place (the fighter's walk takes it a pixel right in his second). */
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
 * The fighter's sword, by frame, taken from the ranger: its blade, guard and pommel. In his second frame he carries it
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
const STAFF = [' Gg', ' GR', 'gn ', ' G ', ' ng', ' G ', 'gn ', ...Array<string>(6).fill(' n ')];
/** The staff's top by frame: rising and falling a row with the hand that holds it (the owner's, 2026-12-08). */
const STAFF_TOP = [2, 3, 2, 1];

/**
 * The bard made a druid: his hat a hood, green as drawn and the hair's colour where hair is chosen, as the bard's hat
 * is; what he carries taken away, the hands that held it kept as skin; the rest of his body the robe (the bard's hose
 * top at his waist with it), his legs closed in it to the ankle, its hem the trim; the staff behind his right hand,
 * rising and falling with it, the snake about its top in the trim (its red tongue as it is).
 */
function druid(f: Frame, k: number): void {
  const { px, lab } = f;
  for (let i = 0; i < 256; i++) {
    const [x, y, c] = [i & 15, i >> 4, px[i]];
    if (c === 0) continue;
    if (lab[i] === 'g') px[i] = c === at('p') ? GREEN : LIGHT_GREEN;
    else if (lab[i] === 't' && y <= 9) [px[i], lab[i]] = [c === at('r') ? GREEN : LIGHT_GREEN, 'm'];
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
  stamp(f, STAFF, 13, STAFF_TOP[k], (c) => (c === GREEN || c === LIGHT_GREEN ? 't' : '.'), true);
}

/**
 * The mage made one in plain robes, for anyone: the staff and the spell's sparkle taken away, the hands that held them kept;
 * the pointed hat gone, the hair over the crown and down to the shoulders; the beard gone, the chin skin and the robe
 * below it, the belt across it.
 */
function robesFromMage(f: Frame): void {
  const { px, lab } = f;
  const set = (x: number, y: number, c: number, r: Region): void => {
    [px[y * 16 + x], lab[y * 16 + x]] = [c, r];
  };
  for (let i = 0; i < 256; i++) {
    const [x, y, c] = [i & 15, i >> 4, px[i]];
    if (c === 0) continue;
    // The staff (the trim's purple and yellow, right of the body).
    if (x >= 13 && (c === at('M') || c === at('y') || lab[i] === 't')) set(x, y, 0, '.');
    // The spell's sparkle top left, the hand in it with it; the staff's glow top right, but for the hand that held it.
    else if ((x <= 4 || (x >= 12 && c !== at('n'))) && y <= 4) set(x, y, 0, '.');
    // The hat: gone above the brow.
    else if (y <= 2 && lab[i] === 'm') set(x, y, 0, '.');
  }
  // Her hair: over the crown, and down beside the face to the shoulders.
  for (const x of [6, 7, 8]) set(x, 2, at('l'), 'h');
  for (const x of [5, 9]) set(x, 2, at('p'), 'h');
  for (const [x, y] of [
    [5, 3],
    [9, 3],
    [5, 4],
    [9, 4],
    [5, 5],
    [9, 5],
  ] as const)
    set(x, y, y === 5 ? at('p') : at('l'), 'h');
  // The beard: the chin's skin on its first row, the robe below, the belt where it crosses.
  for (let i = 0; i < 256; i++) {
    if (lab[i] !== 'b') continue;
    const [x, y] = [i & 15, i >> 4];
    if (y === 5) set(x, y, at('n'), 's');
    else if (px[y * 16 + x - 1] === at('r') || px[y * 16 + x + 1] === at('r')) set(x, y, at('r'), 't');
    else set(x, y, x <= 7 ? at('b') : at('B'), 'm');
  }
  // The arms at the sides: the sleeves spread wide and the hand raised taken in to the body (columns 5 to 10), the
  // hands and gaps that showed there the robe's; then a sleeve down each side from the shoulder, a hand at its end.
  for (let y = 3; y <= 10; y++)
    for (let x = 0; x < 16; x++) {
      const i = y * 16 + x;
      if (x < 5 || x > (y <= 4 ? 9 : 10)) set(x, y, 0, '.');
      else if (y >= 6 && (lab[i] === 's' || px[i] === 0)) set(x, y, x <= 7 ? at('b') : at('B'), 'm');
    }
  // The chin's row clear beside it, so the shoulders sit below the head, not level with the chin.
  for (const x of [4, 10, 11]) set(x, 5, 0, '.');
  for (let y = 6; y <= 9; y++) {
    set(4, y, at('b'), 'm');
    set(11, y, at('B'), 'm');
  }
  set(4, 10, at('n'), 's');
  set(11, 10, at('n'), 's');
  // The right shoulder's corner a pixel lower, rounded.
  set(11, 6, 0, '.');
  // The belt across the whole of the waist; the mouth, red or dark under the beard, the face's skin.
  for (let x = 5; x <= 10; x++) set(x, 9, at('r'), 't');
  set(7, 4, at('n'), 's');
}

/** Each figure made from one of Ultima V's: that figure (by name), and how its frame `k` is made over. */
const MADE: Readonly<Record<string, readonly [string, (f: Frame, k: number) => void]>> = {
  druid: ['Bard', druid],
  robes: ['Mage', robesFromMage],
  tinker: ['Shepherd', (f, k) => stamp(f, ...HAMMER[k], () => '.')],
  knight: [
    'Fighter',
    (f, k) => {
      clear(f, 't');
      stamp(f, SHIELD, ...SHIELD_AT[k], () => 't');
    },
  ],
  ranger: [
    'Fighter',
    (f, k) => {
      clear(f, 't');
      for (const [x, y] of SWORD[k]) [f.px[y * 16 + x], f.lab[y * 16 + x]] = [0, '.'];
      if (k === 1) for (const [x, y] of BELT) [f.px[y * 16 + x], f.lab[y * 16 + x]] = [at('p'), 'm'];
      stamp(f, BOW, ...BOW_AT[k], (c) => (c === at('l') ? 'm' : '.'));
      mirror(f);
    },
  ],
};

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

/**
 * The shared figures' art, by `art` key (game/figures.ts): each made from Ultima V's figures in `tiles` (Ultima V's
 * TILES.16, packed, by its numbers).
 */
export function figureArt(tiles: Uint8Array): Map<string, FigureFrames> {
  const out = new Map<string, FigureFrames>();
  for (const { art } of FIGURE_LIST) if (art !== null && MADE[art]) out.set(art, made(tiles, art));
  return out;
}
