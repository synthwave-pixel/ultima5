/**
 * companionLooks.ts
 *
 * The companions' colours to begin with (companions.ts dresses them): each of the fourteen who may join the party in
 * colours of their own - the eight of Ultima IV in the colour of the virtue each stood for, the six since by where
 * they are found or who they are. Apart from companions.ts, which reads Ultima V's game, so that another game can
 * dress its own people in them (the Ultima IV port's party, a companion to each class).
 */

import { type Appearance, FIGURES, HAIR, type Hue, HUES, PEOPLE_SKIN, TRADE_FIGURE } from './appearance.ts';

/** Clothes, trim and hair (the hues by name, appearanceMenu.ts; the hair by HAIR's) and skin (SKIN's, lightest first). */
export type Preset = [Hue, Hue, string, number];
const H = (name: string): number =>
  ['red', 'orange', 'yellow', 'lime', 'green', 'jade', 'teal', 'azure', 'blue', 'violet', 'magenta', 'rose'].indexOf(name) * 30;

/**
 * Each companion's colours to begin with. Honesty blue, Compassion yellow, Valour red, Justice green, Sacrifice orange,
 * Honour purple, Spirituality white, Humility black, as Ultima IV's virtues were; the others by their places and ways.
 * Each has a skin of their own (the owner's, 2026-12-07), the same in every game.
 */
export const PRESETS: Readonly<Record<string, Preset>> = {
  Mariah: [H('blue'), 'white', 'black', 1], // Honesty; the Lycaeum
  Iolo: [H('yellow'), H('green'), 'white', 2], // Compassion; the old bard
  Geoffrey: [H('red'), H('yellow'), 'brown', 4], // Valour
  Jaana: [H('green'), H('orange'), 'auburn', 3], // Justice; the woods of Yew
  Julia: [H('orange'), H('red'), 'brunette', 5], // Sacrifice
  Dupre: [H('violet'), H('yellow'), 'blonde', 1], // Honour
  Shamino: ['white', H('green'), 'brown', 2], // Spirituality; the ranger
  Katrina: ['black', H('orange'), 'blonde', 0], // Humility; the shepherdess
  Gwenno: [H('rose'), H('yellow'), 'blonde', 0], // Britain; Iolo's wife
  Johne: ['grey', H('violet'), 'white', 3], // Ararat; the hermit gone strange
  Sentri: [H('teal'), 'white', 'black', 6], // Bordermarch
  Gorn: [H('orange'), H('red'), 'auburn', 2], // the barbarian in Blackthorn's cells
  Maxwell: [H('azure'), H('red'), 'brunette', 7], // Serpent's Hold
  Toshi: [H('blue'), H('yellow'), 'black', 3], // Empath Abbey
  Saduj: ['black', H('red'), 'black', 5], // Lord British's castle, Blackthorn's spy
};

/**
 * Ultima IV's eight companions' figures, each their Ultima IV class's (the owner's, 2026-12-07: each companion is one
 * class there, and begins in it in every game). The rest begin in their trade's figure (TRADE_FIGURE).
 */
export const COMPANION_FIGURES: Readonly<Record<string, string>> = {
  Mariah: 'Mage',
  Iolo: 'Bard',
  Geoffrey: 'Fighter',
  Jaana: 'Druid',
  Julia: 'Tinker',
  Dupre: 'Paladin',
  Shamino: 'Ranger',
  Katrina: 'Shepherd',
};

/**
 * The companion `name`'s look as they begin: their own figure (COMPANION_FIGURES) or else their trade's (TRADE_FIGURE),
 * their preset's colours and skin, and their hair where the figure they walk as has a bare head (game/figures.ts
 * hairShows) - their own figure's, or for their trade's, `hairShows` - where a helm, a hat or a hood is kept as drawn.
 */
export function presetLook(name: string, hairShows: boolean): Appearance {
  const p = PRESETS[name];
  const hue = (h: Hue): number => Math.max(0, HUES.indexOf(h));
  if (!p) return { figure: TRADE_FIGURE, skin: PEOPLE_SKIN, hair: 0, main: 0, trim: 0 };
  const own = FIGURES.findIndex((f) => f.name === COMPANION_FIGURES[name]);
  const figure = own >= 0 ? own : TRADE_FIGURE;
  if (own >= 0) hairShows = FIGURES[own].hairShows;
  const hair = hairShows
    ? Math.max(
        0,
        HAIR.findIndex((x) => x.name === p[2]),
      )
    : 0;
  return { figure, skin: p[3], hair, main: hue(p[0]), trim: hue(p[1]) };
}

/** Each of Ultima V's trades' figure (by its class letter): the Avatar's the paladin, a fighter's the fighter. */
const TRADE: Readonly<Record<string, string>> = { A: 'Paladin', M: 'Mage', B: 'Bard', F: 'Fighter' };

/** The companion's look as they begin, by their class's letter (Ultima V's), their hair as their trade's figure shows it. */
export function preset(name: string, cls: number): Appearance {
  const figure = FIGURES.find((f) => f.name === TRADE[String.fromCharCode(cls)]);
  return presetLook(name, figure?.hairShows ?? false);
}
