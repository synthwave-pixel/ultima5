/**
 * campShortcuts.ts
 *
 * The camp's shortcuts (the port's, Story and Modern: docs/superpowers/specs/2026-12-09-u5-timed-camp-design.md): waits to
 * the minute for what runs by the clock. Until Nightfall, when the moongates rise (frame.ts moongates); Until Midnight,
 * when any gate leads to the Shrine of Spirituality and the reagents may be gathered (items.ts findReagent); After
 * Midnight, when a gate turns from Felucca's destination to Trammel's (moongate.ts). Each only where it means something:
 * on or beside a gate site, the midnight ones there once the secret is learnt; Until Midnight on or beside a reagent's
 * spot always.
 */

import type { Game } from './game.ts';
import { clueHeard, placeClues } from './placeClues.ts';

/** Fog.named's key for having reached the Shrine of Spirituality (by a moongate at midnight: moongate.ts). */
export const SPIRITUALITY_REACHED = 'shrine:6';

/** A shortcut: its line, the minutes it camps, and those as hours rounded up (for its line, and the rest's rule). */
export interface Shortcut {
  label: 'Until Nightfall' | 'Until Midnight' | 'After Midnight';
  minutes: number;
  hours: number;
}

/** Minutes from now to `hour`:`minute`, the next time it comes (never 0: a target now is a day away). */
function minutesTo(g: Game, hour: number, minute: number): number {
  const d = (hour * 60 + minute - (g.s.hour * 60 + g.s.minute) + 1440) % 1440;
  return d === 0 ? 1440 : d;
}

/** Whether (x, y) is the party's square or one of the eight round it, on Britannia's wrapping map. */
function beside(g: Game, x: number, y: number): boolean {
  const near = (a: number, b: number): boolean => {
    const d = (a - b) & 0xff;
    return d <= 1 || d === 0xff;
  };
  return near(g.s.x, x) && near(g.s.y, y);
}

/** On or beside a square where a moonstone lies buried, here: where a moongate rises by night (frame.ts moongates). */
function byGateSite(g: Game): boolean {
  const s = g.s;
  for (let i = 0; i < 8; i++)
    if (s.moonstoneHeld[i] === s.mapId && s.moonstoneZ[i] === s.level && beside(g, s.moonstoneX[i], s.moonstoneY[i])) return true;
  return false;
}

/** On or beside one of the three spots where mandrake and nightshade are found at midnight (items.ts findReagent). */
function byReagentSpot(g: Game): boolean {
  const [xs, ys] = [g.data.bytes(0x3e66, 3), g.data.bytes(0x3e6a, 3)];
  for (let i = 0; i < 3; i++) if (beside(g, xs[i], ys[i])) return true;
  return false;
}

/**
 * Whether the party knows a moongate leads to the Shrine of Spirituality at midnight: Lady Janell's line heard, or the
 * shrine reached - or, a game saved before that was kept, Spirituality's quest begun.
 */
export function midnightGateKnown(g: Game): boolean {
  if (g.fog.named.has(SPIRITUALITY_REACHED)) return true;
  if ((g.s.questActive | g.s.questDone) & (1 << 6)) return true;
  for (const clues of placeClues(g).values())
    for (const c of clues) if (/moongate/i.test(c.text) && /midnight/i.test(c.text) && clueHeard(g, c, g.notes)) return true;
  return false;
}

/** The shortcuts the camp offers here and now, in the order they come: none away from a gate site or a reagent spot. */
export function campShortcuts(g: Game): Shortcut[] {
  const s = g.s;
  if (s.mapId !== 0) return [];
  const gate = byGateSite(g);
  const reagent = byReagentSpot(g);
  if (!gate && !reagent) return [];
  const known = gate && midnightGateKnown(g);
  const now = s.hour * 60 + s.minute;
  const out: Shortcut[] = [];
  const add = (label: Shortcut['label'], hour: number, minute: number): void => {
    const minutes = minutesTo(g, hour, minute);
    out.push({ label, minutes, hours: Math.ceil(minutes / 60) });
  };
  // The gate down: 05:00 to 19:59.
  if (gate && s.hour >= 5 && s.hour < 20) add('Until Nightfall', 20, 0);
  // Not while the shrine's ten minutes are open, at a gate; not in the reagents' hour, at their spot.
  if ((known && now >= 10) || (reagent && s.hour !== 0)) add('Until Midnight', 0, 0);
  // Not while Trammel's gate is open, 00:10 to 04:59.
  if (known && (now < 10 || s.hour >= 5)) add('After Midnight', 0, 10);
  return out;
}
