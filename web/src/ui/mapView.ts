/**
 * mapView.ts
 *
 * The maps over the game, two pixels a square.
 *
 * Inside a town, keep or castle the map opens on that level, drawn from
 * the tiles standing there; in a dungeon, on that level as the Enhanced
 * map draws it, in the look's tiles, its passages unrolled from where the
 * party stands. Either shows only what the party has seen (interiorMap.ts).
 *
 * Britannia opens on the map the party set out with: coasts drawn in ink
 * on paper (parchment.ts), the places the mapmaker knew marked in brown,
 * and painted over it, as it is seen, what the party has found for
 * itself - every square the viewport has shown, in the colours of the
 * tiles standing there. The Underworld has no drawn map: it is dark
 * until it is walked, and the player cannot turn to it at all until the
 * party has been down there.
 *
 * The marks on the paper are the mapmaker's, the cloth map's names for
 * the land among them, each named from DATA.OVL once the party knows it
 * (mapMarks.ts); the cloth map from the box, where the player has put it
 * beside the page, is one of the maps too.
 *
 * The map itself, its controls and its legend, is any game's
 * (worldMapView.ts showWorldMap); showMap gives it Ultima V's worlds,
 * party, names and pages as a WorldMapSource.
 */

import { readFont } from '../data/font.ts';
import { readBritannia, readLocations, readUnderworld, SETTLEMENTS, type Location } from '../data/maps.ts';
import type { Game } from '../game/game.ts';
import { asPad } from '../game/input.ts';
import { padKeyAt } from '../game/keyPlaces.ts';
import { knowsPlace } from '../game/placeNames.ts';
import { CELL_NAMES, cellKind, dungeonPicture, INTERIOR_PIXELS, townPicture } from './interiorMap.ts';
import { marksFor } from './mapMarks.ts';
import { drawParchment } from './parchment.ts';
import type { StandardArt } from './standardArt.ts';
import { showWorldMap, type WorldMapHere, type WorldMapLevel, type WorldMapPlace } from './worldMapView.ts';

/** The controller's and touch pad's way into the map while it shows (worldMapView.ts), as the game reaches it. */
export { mapKey } from './worldMapView.ts';

/** A name as a line is printed: IOLO'S HUT becomes Iolo's Hut. */
function titled(name: string): string {
  return name
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(' ');
}

/** A level's name on the map's legend: a town's basement, else its level counted from 1 (#84). */
const levelName = (level: number): string => (level < 0 ? 'basement' : `level ${level + 1}`);

/**
 * The levels of place `loc` the party has seen, the highest first - a town's top floor down to its basement, a
 * dungeon's first level down to its eighth - each with the map's picture of it and its number, and where its map opens:
 * `opensOn`, the level the party is on, else a town's first and a dungeon's highest seen - its deepest seen from the
 * Underworld (`below`), where the party comes up into it (#84).
 */
export function placeLevels(
  g: Game,
  loc: Location,
  tiles: Uint8Array,
  art: StandardArt | null,
  below: boolean,
): { levels: (WorldMapLevel & { level: number })[]; opensOn: number } {
  const dungeon = loc.id > SETTLEMENTS;
  const all = dungeon ? [0, 1, 2, 3, 4, 5, 6, 7] : [...(loc.levels ?? [0])].reverse();
  const name = titled(loc.name);
  const levels = all
    .filter((level) => g.fog.placeSeen(loc.id, level))
    .map((level) => ({
      level,
      name: `${name}, ${levelName(level)}`,
      picture: (lit: boolean) => (dungeon ? dungeonPicture(g, loc.id, level, tiles, art) : townPicture(g, loc, level, tiles, art, lit)),
    }));
  const at = (level: number): number => levels.findIndex((l) => (l.level & 0xff) === (level & 0xff));
  const here = g.s.mapId === loc.id ? at(g.s.level) : -1;
  const opensOn = here >= 0 ? here : dungeon ? (below ? levels.length - 1 : 0) : Math.max(0, at(0));
  return { levels, opensOn };
}

/** Ultima V's cloth map's picture, where the player has put one beside the page. */
const CLOTH = 'U5map.jpg';

/** What the map counts the party as knowing, by a mark's key (placeNames.ts knowsPlace): a place heard named. */
export const mapKnows =
  (g: Game) =>
  (key: string): boolean =>
    knowsPlace(g, key);

/**
 * Show Ultima V's maps until closed: on the place where the party is, or - `focus`, a mark's key ("place:<id>",
 * "shrine:<n>": the journal's View) - on that place, chosen, on whichever world has it, shown though not yet seen.
 * Britannia, drawn on paper, and the Underworld, dark till walked and offered once the party has been down there; the
 * town, keep, castle or dungeon the party is in; and the cloth map, where the player has put one beside the page.
 */
export function showMap(
  g: Game,
  tiles: Uint8Array,
  underworld: boolean,
  onClose: () => void,
  art: StandardArt | null = null,
  focus = '',
): Promise<void> {
  const brit = readBritannia(g.data.files, g.data.ovl).tiles;
  const under = readUnderworld(g.data.files).tiles;
  // Where the party is standing, if that is a place with a map of its own.
  const inside = g.s.mapId > 0 && g.s.mapId < 0x80;
  const dungeon = inside && g.s.mapId > SETTLEMENTS;
  const where = inside && !dungeon ? (readLocations(g.data.ovl).find((l) => l.id === g.s.mapId) ?? null) : null;
  // The place nearest the party chosen from the start, so a place is always marked: from where the party stands
  // outdoors, or from the entrance of the town or dungeon it is in.
  const entrance = inside ? (readLocations(g.data.ovl).find((l) => l.id === g.s.mapId) ?? null) : null;
  /** Where the party is on Britannia (or the Underworld): its square outdoors, or the square of the place it is inside. */
  const partyOn = (below: boolean): { x: number; y: number } | null => {
    const s = g.s;
    if (s.mapId === 0) return (s.level === 0xff) === below ? { x: s.x, y: s.y } : null;
    return entrance && !below ? { x: entrance.x, y: entrance.y } : null;
  };
  /** Where the party stands, said plainly: the cell it is in underground, the level it is on above. */
  const hereName = (): string => {
    if (dungeon) return CELL_NAMES[cellKind(g.s.dungeon[g.s.level * 0x40 + (g.s.y & 7) * 8 + (g.s.x & 7)])];
    return where ? titled(where.name) : '';
  };
  // Where the party is: its level first, the place's other levels seen a step up or down the d-pad.
  const ownPlace = (): WorldMapHere | null => {
    if (!entrance) return null;
    const { levels, opensOn } = placeLevels(g, entrance, tiles, art, false);
    if (!levels.length) return null;
    const on = levels[opensOn];
    if ((on.level & 0xff) === (g.s.level & 0xff)) levels[opensOn] = { ...on, name: hereName() || on.name };
    return { size: INTERIOR_PIXELS, levels, opensOn, blinks: !dungeon };
  };
  const here = dungeon || where ? ownPlace() : null;
  const locations = readLocations(g.data.ovl);
  /** A place the party has been in, A on its mark (#84): "place:<id>" - a town, keep, castle, hut or dungeon. */
  const placeMap = (key: string, world: number): WorldMapPlace | null => {
    const id = Number(/^place:(\d+)$/.exec(key)?.[1]);
    const loc = locations.find((l) => l.id === id);
    if (!loc) return null;
    const { levels, opensOn } = placeLevels(g, loc, tiles, art, world === 1);
    return levels.length ? { size: INTERIOR_PIXELS, levels, opensOn, blinks: loc.id <= SETTLEMENTS } : null;
  };
  return showWorldMap({
    worlds: [
      {
        tiles: brit,
        paper: drawParchment(brit),
        seen: g.fog.of(false),
        marks: marksFor(g.data.ovl, g.s, brit, false, g.fog),
        party: partyOn(false),
        offered: true,
      },
      {
        tiles: under,
        paper: null,
        seen: g.fog.of(true),
        marks: marksFor(g.data.ovl, g.s, under, true, g.fog),
        party: partyOn(true),
        offered: g.fog.knowsUnderworld,
      },
    ],
    opensOn: underworld && g.fog.knowsUnderworld ? 1 : 0,
    from: entrance ? { x: entrance.x, y: entrance.y } : { x: g.s.x, y: g.s.y },
    partyName: g.s.members[0].name || 'Avatar',
    knows: mapKnows(g),
    font: readFont(g.data.files.get('IBM.CH')),
    tiles,
    // A square is a byte, so the map tiles are the first 256 (the actors' tiles above them stand on no square).
    tileCount: 256,
    art,
    focus,
    cloth: `${import.meta.env.BASE_URL}${CLOTH}`,
    ...(here ? { here } : {}),
    placeMap,
    // A keyboard read as a controller is one here too (input.ts asPad), its keys by their place (keyPlaces.ts): Z
    // names, X the other page, a letter that is no button nothing.
    keyOf: (code, place) => (g.options.input === 'controller' ? asPad(g, padKeyAt(place) || code) : code),
    onClose,
  });
}
