import { afterEach, describe, expect, it } from 'vitest';
import type { Font } from '../src/data/font.ts';
import { lzwDecompress } from '../src/data/lzw.ts';
import { readLocations } from '../src/data/maps.ts';
import { Pad, K } from '../src/game/io.ts';
import { placeLevels } from '../src/ui/mapView.ts';
import { WORLD_SIZE } from '../src/ui/parchment.ts';
import { mapKey, showWorldMap, type WorldMapPlace, type WorldMapSource } from '../src/ui/worldMapView.ts';
import { fakePage, type FakePage } from './fakeMapDom.ts';
import { newGame } from './helpers.ts';

/**
 * Discussion #84: a place's map opened from the world's map, as the ultima3 port's - A on a town's or a dungeon's mark
 * opens it, where the party has been in it; up and down on the d-pad step through its levels, higher and deeper; B goes
 * back to the world.
 */
describe("a place's map opened from the world (worldMapView.ts)", () => {
  let page: FakePage | null = null;
  afterEach(() => {
    mapKey(K.Escape);
    page?.restore();
    page = null;
  });

  const font: Font = { rows: new Uint8Array(1024) };
  const SIZE = 64;
  /** A level drawn all in one colour, so the picture put on the screen says which level it is. */
  const level = (n: number) => ({ name: `Testville, level ${n}`, picture: () => new Uint32Array(SIZE * SIZE).fill(0xff000000 + n) });
  const opens: string[] = [];

  const open = (
    placeMap: WorldMapSource['placeMap'],
    more: Partial<WorldMapSource> = {},
    party = false,
  ): { closed: () => boolean; shown: () => number | null; showing: () => 'place' | 'world' } => {
    page = fakePage();
    let closed = false;
    const seen = new Uint8Array(WORLD_SIZE * WORLD_SIZE).fill(1);
    void showWorldMap({
      worlds: [
        {
          tiles: new Uint8Array(WORLD_SIZE * WORLD_SIZE),
          paper: null,
          seen,
          marks: [{ x: 40, y: 40, kind: 'towne', name: 'Testville', key: 'place:5', onPaper: true }],
          party: party ? { x: 40, y: 40 } : null,
          offered: true,
        },
      ],
      opensOn: 0,
      from: { x: 40, y: 40 },
      partyName: 'Kestrel',
      knows: () => true,
      font,
      tiles: new Uint8Array(4 * 128),
      tileCount: 4,
      art: null,
      onClose: () => (closed = true),
      ...(placeMap ? { placeMap } : {}),
      ...more,
    });
    const shown = (): number | null => {
      const put = page!.made.filter((e) => e.tag === 'canvas' && e.put?.width === SIZE).at(-1)?.put;
      return put ? new Uint32Array(put.data.buffer.slice(0))[0] - 0xff000000 : null;
    };
    /** Which page the frame shows: a place's picture (SIZE square), else a world's. */
    const showing = (): 'place' | 'world' => (page!.body.children[0]?.children[0]?.children[0]?.put?.width === SIZE ? 'place' : 'world');
    return { closed: () => closed, shown, showing };
  };

  const testville = (key: string): WorldMapPlace | null => {
    opens.push(key);
    return { size: SIZE, levels: [level(3), level(2), level(1)], opensOn: 2, blinks: true };
  };

  it('opens the place on A, on the level it opens on, and steps higher and deeper on the d-pad', () => {
    const map = open(testville);
    expect(map.shown()).toBeNull();
    mapKey(Pad.A);
    expect(opens.at(-1)).toBe('place:5');
    expect(map.shown()).toBe(1);
    mapKey(K.Down); // already the lowest: stays
    expect(map.shown()).toBe(1);
    mapKey(K.Up);
    expect(map.shown()).toBe(2);
    mapKey(K.Up);
    expect(map.shown()).toBe(3);
  });

  it('goes up from the top level to the world it was opened from, as B does, the map still open', () => {
    const map = open(testville);
    mapKey(Pad.A);
    for (let i = 0; i < 2; i++) mapKey(K.Up);
    expect(map.showing()).toBe('place');
    mapKey(K.Up); // the top: up to the world
    expect(map.showing()).toBe('world');
    expect(map.closed()).toBe(false);
    mapKey(Pad.B); // B now closes, as on the world
    expect(map.closed()).toBe(true);
  });

  it('goes back to the world on B, the map still open, and closes on the next', () => {
    const map = open(testville);
    mapKey(Pad.A);
    expect(map.shown()).toBe(1);
    mapKey(Pad.B);
    expect(map.closed()).toBe(false);
    mapKey(Pad.B);
    expect(map.closed()).toBe(true);
  });

  it("goes up from the top of the party's own place to the world the party is on, not on a key held (the owner's, 2026-12-01)", () => {
    const here = (): WorldMapPlace => ({ size: SIZE, levels: [level(2), level(1)], opensOn: 1, blinks: true });
    const map = open(undefined, { here: here() }, true);
    // The party's place first, on its level; up a level, then up to the world.
    expect(map.showing()).toBe('place');
    expect(map.shown()).toBe(1);
    mapKey(K.Up);
    expect(map.shown()).toBe(2);
    // A key held at the top: its presses come again, and leave the map where it is.
    const held = { key: 'ArrowUp', repeat: true, preventDefault: () => {}, stopPropagation: () => {} };
    (window as unknown as { fire(type: string, e: unknown): void }).fire('keydown', held);
    expect(map.showing()).toBe('place');
    // A d-pad held on a controller (or the touch pad): its repeats come as held, and leave the map where it is too.
    mapKey(K.Up, true);
    expect(map.showing()).toBe('place');
    mapKey(K.Up);
    expect(map.showing()).toBe('world');
    // B on the world closes the map, as it always has.
    mapKey(Pad.B);
    expect(map.closed()).toBe(true);
  });

  it('opens nothing where the party has not been in the place', () => {
    const map = open(() => null);
    mapKey(Pad.A);
    expect(map.shown()).toBeNull();
    expect(map.closed()).toBe(false);
  });
});

describe("Ultima V's place levels (mapView.ts placeLevels)", () => {
  const setup = () => {
    const { g } = newGame();
    const tiles = lzwDecompress(g.data.files.get('TILES.16'));
    const locs = readLocations(g.data.ovl);
    return { g, tiles, locs };
  };

  it("offers a town's levels seen, the highest first, opening on the first floor", () => {
    const { g, tiles, locs } = setup();
    const castle = locs.find((l) => (l.levels?.length ?? 0) >= 3 && l.levels!.includes(-1))!;
    for (const lv of castle.levels!) g.fog.markPlace(castle.id, lv, 5, 5);
    const { levels, opensOn } = placeLevels(g, castle, tiles, null, false);
    expect(levels.map((l) => l.level)).toEqual([...castle.levels!].reverse());
    expect(levels[opensOn].level).toBe(0);
    expect(levels.at(-1)!.name).toMatch(/basement$/);
    expect(levels[opensOn].name).toMatch(/level 1$/);
  });

  it('leaves out the levels never seen', () => {
    const { g, tiles, locs } = setup();
    const castle = locs.find((l) => (l.levels?.length ?? 0) >= 3)!;
    g.fog.markPlace(castle.id, castle.levels!.at(-1)!, 5, 5);
    const { levels, opensOn } = placeLevels(g, castle, tiles, null, false);
    expect(levels.map((l) => l.level)).toEqual([castle.levels!.at(-1)]);
    expect(opensOn).toBe(0);
  });

  it('opens a dungeon on its highest level seen, from the Underworld on its deepest, and draws it from DUNGEON.DAT', () => {
    const { g, tiles, locs } = setup();
    const deceit = locs.find((l) => l.id === 0x21)!;
    for (const lv of [0, 2, 5]) for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) g.fog.markPlace(deceit.id, lv, x, y);
    const above = placeLevels(g, deceit, tiles, null, false);
    expect(above.levels.map((l) => l.level)).toEqual([0, 2, 5]);
    expect(above.levels[above.opensOn].level).toBe(0);
    const below = placeLevels(g, deceit, tiles, null, true);
    expect(below.levels[below.opensOn].level).toBe(5);
    // The party nowhere near it, the level drawn from the dungeon's own file: not all dark.
    const px = above.levels[1].picture(true);
    expect(new Set(px).size).toBeGreaterThan(2);
  });
});
