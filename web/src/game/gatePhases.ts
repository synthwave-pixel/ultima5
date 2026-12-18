/**
 * gatePhases.ts
 *
 * Gate Travel's question on a controller (issue 106): "To phase:" asked
 * as a list of the eight phases, each line the moon's own glyph and where
 * that phase's moonstone now lies - for the spell goes to the stone, not
 * to a gate (moongate.ts toMoonstone), and a stone may be dug up and
 * buried anywhere.
 *
 * A stone in a town or dungeon is named by the place and its level (the
 * party carried it there, so knows it). A stone outdoors, in Britannia or
 * the Underworld, is named by the nearest place on the map, as the map
 * calls it (a name, or "Towne?" till the name is learnt) - or "?" where
 * the party has never seen its square. A stone the party carries has
 * nowhere to go: its line is grey and cannot be chosen.
 *
 * Typed, the question is as it was in 1988: a digit.
 */

import { readBritannia, readLocations, readUnderworld, SETTLEMENTS, WORLD_SIZE } from '../data/maps.ts';
import { marksFor } from '../ui/mapMarks.ts';
import { labelOf, nearestMark } from '../ui/worldMarks.ts';
import type { Game } from './game.ts';
import { K } from './io.ts';
import { choose, restoreView, type Item } from './menu.ts';
import { knowsPlace } from './placeNames.ts';

/** A name as a line is printed: SHAME becomes Shame. */
function titled(name: string): string {
  return name
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** Where moonstone `i` lies, as its line says it. */
function whereStone(g: Game, i: number): string {
  const s = g.s;
  const held = s.moonstoneHeld[i];
  if (held === 0xff) return 'carried';
  const z = s.moonstoneZ[i];
  if (held !== 0) {
    const loc = readLocations(g.data.ovl).find((l) => l.id === held);
    if (!loc) return '?';
    const name = titled(loc.name);
    const level = (z << 24) >> 24; // a town's basement is -1
    if (loc.id > SETTLEMENTS) return `${name}, level ${level + 1}`;
    if ((loc.levels?.length ?? 1) < 2) return name;
    return `${name}, ${level < 0 ? 'basement' : `level ${level + 1}`}`;
  }
  const under = z !== 0;
  const x = s.moonstoneX[i];
  const y = s.moonstoneY[i];
  if (!g.fog.seen(under, x, y)) return '?';
  const map = under ? readUnderworld(g.data.files).tiles : readBritannia(g.data.files, g.data.ovl).tiles;
  // The places on the map: not the gates themselves (a stone at its gate would be named by its own ring), nor the
  // cloth map's names for the land.
  const marks = marksFor(g.data.ovl, s, map, under, g.fog).filter(
    (m) => m.kind !== 'moongate' && m.kind !== 'gate-known' && m.kind !== 'region',
  );
  const at = nearestMark(marks, x, y, WORLD_SIZE);
  return at < 0 ? '?' : labelOf(marks[at], (key) => knowsPlace(g, key)) || '?';
}

/** The eight phases' lines: the digit (its moon's glyph drawn over it) and where its stone lies. */
export function gateLines(g: Game): Item[] {
  return Array.from({ length: 8 }, (_, i) => {
    const where = whereStone(g, i);
    return { label: `${i + 1} - ${where}`, glyph: 0x30 + i, enabled: where !== 'carried' };
  });
}

/** Gate Travel's phase, chosen from the list: its digit ('1' to '8'), or Space for none (B). */
export async function choosePhase(g: Game): Promise<number> {
  const at = await choose(g, 'To phase', gateLines(g), 0, true);
  await restoreView(g);
  return at < 0 ? K.Space : 0x31 + at;
}
