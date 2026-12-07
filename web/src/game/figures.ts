/**
 * figures.ts
 *
 * The figures a look may take, the same in every game (the owner's, 2026-12-07: Ultima IV and Ultima V share one set):
 * Ultima V's five the Avatar has always had, then six of the Ultima IV port's, then Ultima V's fighter companions'
 * figure. The Avatar and every companion may choose any of them. A saved look keeps its figure by its place here, so
 * the list only ever grows at its end: never reorder it, never take one out.
 *
 * Copied whole between the games' repositories, as companionLooks.ts is; nothing in it is one game's. Where a figure's
 * art comes from is the game's (appearance.ts places each), by the figure's `art`.
 */

/** A figure: its name in the menu, whether its head is bare, and where its art comes from. */
export interface FigureEntry {
  /** Its name in the Appearance screen's Figure row (nine letters at most). */
  name: string;
  /**
   * Whether its head is bare - no helm, hat or hood - so a hair colour shows as drawn on whoever wears it as they
   * begin (companionLooks.ts presetLook): the mage's, the shepherd's, the tinker's and the women's.
   */
  hairShows: boolean;
  /**
   * Where its art comes from: null for one of Ultima V's own figures (each game draws it from Ultima V's tiles); else
   * its key in the shared figures' art (ui/figureArt.ts), built from Ultima V's figures and the shared sheet.
   */
  art: string | null;
}

export const FIGURE_LIST: readonly FigureEntry[] = [
  { name: 'Fighter', hairShows: false, art: null },
  { name: 'Mage', hairShows: true, art: null },
  { name: 'Bard', hairShows: false, art: null },
  { name: 'Jester', hairShows: false, art: null },
  { name: 'Shepherd', hairShows: true, art: null },
  { name: 'Druid', hairShows: false, art: 'druid' },
  { name: 'Tinker', hairShows: true, art: 'tinker' },
  { name: 'Paladin', hairShows: false, art: 'paladin' },
  { name: 'Ranger', hairShows: false, art: 'ranger' },
  { name: 'Gown', hairShows: true, art: 'gown' },
  { name: 'Dress', hairShows: true, art: 'dress' },
  { name: 'Knight', hairShows: false, art: null },
];

/** A companion's look that walks as their trade's figure (the default, a mirror never visited). */
export const TRADE_FIGURE = -1;
