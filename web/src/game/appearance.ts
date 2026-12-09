/**
 * appearance.ts
 *
 * The Avatar's appearance (the port's own, as Ultima VI and Ultima Online let the player choose one), and a
 * companion's: a figure of those the games share (game/figures.ts) - Ultima V's paladin the Avatar is drawn as, its
 * mage, bard, jester as a rogue and townsman as a shepherd, the Ultima IV port's five, Ultima V's fighter - and its skin,
 * hair and clothes recoloured from presets. Appearance only: the Avatar's class stays Avatar. Drawn in the Modern PC
 * tiles alone (standardArt.ts); every other set draws the Avatar as it is, the appearance kept.
 */

import type { GameCore } from './gameCore.ts';
import type { Game } from './game.ts';
import { type FigureEntry, FIGURE_LIST, TRADE_FIGURE } from './figures.ts';

export { TRADE_FIGURE } from './figures.ts';

export interface Appearance {
  /** Index into FIGURES; for a companion, TRADE_FIGURE (-1) for their trade's (game/figures.ts). */
  figure: number;
  /** Index into SKIN. */
  skin: number;
  /** Index into HAIR. */
  hair: number;
  /** The main clothes' and the trim's hue: index into HUES (0 as drawn). */
  main: number;
  trim: number;
}

/**
 * A figure a look may take (game/figures.ts, the same in every game): its name in the menu, whether its head is bare,
 * where its art comes from, and - where this game has drawn it - its first walking frame (the art's tile; four in all).
 * One with no `base` is not offered here (offeredFigures): a look naming it is kept, and drawn as the Paladin.
 */
export interface Figure extends FigureEntry {
  base?: number;
}

/** Ultima V's own figures' first walking frames, in Ultima V's tiles - which every game here draws them from. */
const ULTIMA_V_BASES: Readonly<Record<string, number>> = {
  Paladin: 0x14c,
  Mage: 0x140,
  Bard: 0x144,
  Jester: 0x158,
  Shepherd: 0x150,
  Fighter: 0x148,
};

const figures: Figure[] = FIGURE_LIST.map((f) => ({ ...f, ...(ULTIMA_V_BASES[f.name] !== undefined && { base: ULTIMA_V_BASES[f.name] }) }));

/** The figures, as game/figures.ts lists them. A look is saved by its index here. */
export const FIGURES: readonly Figure[] = figures;

/**
 * Where this game has drawn the shared figures (game/figures.ts `art`): each named figure's first walking frame, its
 * regions given by avatarRegions.ts addMask. Call it before a look is drawn; a figure not placed is not offered.
 */
export function placeFigures(bases: Readonly<Record<string, number>>): void {
  for (const f of figures) if (bases[f.name] !== undefined) f.base = bases[f.name];
}

/** The figures this game offers, by index: those it has drawn (placeFigures), in the list's order. */
export const offeredFigures = (): number[] => [...figures.keys()].filter((k) => figures[k].base !== undefined);

/** The first frame figure `k` is drawn from: its own where drawn, else the Paladin's. */
export const figureBase = (k: number): number => FIGURES[k]?.base ?? FIGURES[0].base!;

/**
 * The frame a companion walking in `tile` (their trade's figure's frame) is drawn in, wearing `figure`: the same step
 * of the chosen figure's walk where this game has drawn it, else their trade's own (TRADE_FIGURE, or one it lacks).
 */
export function figureFrame(tile: number, figure: number): number {
  const base = figure >= 0 ? FIGURES[figure]?.base : undefined;
  return base === undefined ? tile : base + (tile & 3);
}

/** Skin, lightest to darkest: each [light, mid, shade] (0xRRGGBB), for the step of the EGA colour it replaces. */
export const SKIN: readonly [number, number, number][] = [
  [0xe8c4a8, 0xd4a684, 0xa87a5c],
  [0xdcb08a, 0xc49470, 0x946848],
  [0xd0a070, 0xb8865a, 0x8a603c],
  [0xc89868, 0xb07c50, 0x825a36],
  [0xb07a4c, 0x98643a, 0x6e4526],
  [0x8e5a36, 0x784828, 0x54321a],
  [0x6a4228, 0x58341e, 0x3c2414],
  [0x4a2e1c, 0x3c2416, 0x28180e],
];

/** The people of Sosaria's skin: a light brown, common to many (the Avatar's to begin with). */
export const PEOPLE_SKIN = 3;

/**
 * Hair, first as drawn ("default": the paladin's helm, the bard's hat, the jester's hood, the mage's and the
 * shepherd's own hair); any other colour dyes the hair and turns a helm, a hat or a hood into hair of that colour.
 */
export const HAIR: readonly { name: string; ramp: [number, number, number] | null }[] = [
  { name: 'default', ramp: null },
  { name: 'blonde', ramp: [0xe8d078, 0xc8a850, 0x8e7430] },
  { name: 'brown', ramp: [0x9a6a3e, 0x7a5230, 0x54381e] },
  { name: 'brunette', ramp: [0x6a4628, 0x50341c, 0x362212] },
  { name: 'black', ramp: [0x4a4a52, 0x2e2e34, 0x1a1a1e] },
  { name: 'white', ramp: [0xf0ece0, 0xc8c4b8, 0x8e8a80] },
  { name: 'auburn', ramp: [0xb0603a, 0x8e4a2a, 0x62321a] },
  { name: 'green', ramp: [0x4e7a3e, 0x36582a, 0x223a1a] },
  { name: 'purple', ramp: [0x7a4e8e, 0x5a3668, 0x3a2244] },
];

/** A colour for the clothes: a hue (degrees), as drawn (null), or one of no hue - white, grey or black. */
export type Hue = number | null | 'white' | 'grey' | 'black';

/** The clothes' colours: first as drawn, then the twelve hues, thirty degrees apart, then white, grey and black. */
export const HUES: readonly Hue[] = [null, ...Array.from({ length: 12 }, (_, i) => i * 30), 'white', 'grey', 'black'];

export const DEFAULT_APPEARANCE: Appearance = { figure: 0, skin: PEOPLE_SKIN, hair: 0, main: 0, trim: 0 };

/**
 * The step of a ramp (0 light, 1 mid, 2 shade) an EGA colour stands for, in skin and in hair (the druid's hood, light
 * and dark green, dyed as a hat is).
 */
export const SKIN_STEP: Record<number, number> = { 14: 0, 12: 0, 15: 0, 6: 1, 7: 1, 4: 2, 8: 2 };
export const HAIR_STEP: Record<number, number> = { 15: 0, 14: 0, 7: 1, 6: 1, 10: 1, 8: 2, 4: 2, 2: 2 };

/** Each field's range: the figure's as many as the list has. */
const ranges = (): Record<keyof Appearance, number> => ({
  figure: FIGURES.length,
  skin: SKIN.length,
  hair: HAIR.length,
  main: HUES.length,
  trim: HUES.length,
});

/**
 * `x` as an appearance, or the default where it is not a whole one within the ranges (an older save, a damaged one) -
 * but a figure past those there are (another game's, a newer copy's) the Paladin, the rest of the look kept. A
 * `companion`'s may be TRADE_FIGURE, their trade's, as is one past those there are; their default is their trade's too.
 */
export function validAppearance(x: unknown, companion = false): Appearance {
  const fallback = companion ? { ...DEFAULT_APPEARANCE, figure: TRADE_FIGURE } : { ...DEFAULT_APPEARANCE };
  if (typeof x !== 'object' || x === null) return fallback;
  const a = x as Record<string, unknown>;
  for (const [k, n] of Object.entries(ranges())) {
    const v = a[k];
    if (typeof v !== 'number' || !Number.isInteger(v)) return fallback;
    if (v < 0 && !(companion && k === 'figure' && v === TRADE_FIGURE)) return fallback;
    if (v >= n && k !== 'figure') return fallback;
  }
  const figure = (a.figure as number) < FIGURES.length ? a.figure : companion ? TRADE_FIGURE : 0;
  return { figure, skin: a.skin, hair: a.hair, main: a.main, trim: a.trim } as Appearance;
}

/**
 * A companion's look as a save keeps it: marked (v) as of the shared figures, so a look saved before them - whose figure
 * was always their trade's, 0 the only one written - is read back as their trade's (companionLookFromSave).
 */
export function companionLookToSave(look: Appearance): Appearance & { v: number } {
  return { ...look, v: COMPANION_LOOK_VERSION };
}

/** A companion's look as a save gave it (companionLookToSave), or as one from before the mark: their trade's figure. */
export function companionLookFromSave(x: unknown): Appearance {
  const look = validAppearance(x, true);
  const v = typeof x === 'object' && x !== null ? (x as { v?: unknown }).v : undefined;
  return typeof v === 'number' && v >= COMPANION_LOOK_VERSION ? look : { ...look, figure: TRADE_FIGURE };
}

/** The mark of a companion's saved look whose figure is chosen (companionLookToSave). */
const COMPANION_LOOK_VERSION = 2;

/**
 * A random appearance ("Surprise me"), by `random` (lo to hi inclusive): a figure this game offers - or, for a
 * `companion`, their trade's among them.
 */
export function randomAppearance(random: (lo: number, hi: number) => number, companion = false): Appearance {
  const choices = [...(companion ? [TRADE_FIGURE] : []), ...offeredFigures()];
  return {
    figure: choices[random(0, choices.length - 1)],
    skin: random(0, SKIN.length - 1),
    hair: random(0, HAIR.length - 1),
    main: random(0, HUES.length - 1),
    trim: random(0, HUES.length - 1),
  };
}

/** The save's gender for an Avatar addressed as Lady. */
export const LADY = 0x0c;

/** Whether the Avatar is addressed as Lady (the save's gender LADY): a mage, then, has no beard. */
export const addressedAsLady = (g: Game): boolean => g.s.members[0].gender === LADY;

/** Whether the Avatar's appearance is drawn, and may be changed: the Standard look with the Modern PC tiles. */
export function customisable(g: GameCore): boolean {
  return g.options.tileSet === 'standard' && g.options.tiles === 'modern-pc';
}
