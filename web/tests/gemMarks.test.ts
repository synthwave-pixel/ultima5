import { describe, expect, it } from 'vitest';
import { actor } from '../src/game/actors.ts';
import { dungeonView } from '../src/game/dungeon.ts';
import { Pad } from '../src/game/io.ts';
import { viewGem } from '../src/game/look.ts';
import { enterWorld } from '../src/game/outdoors.ts';
import { T } from '../src/game/tiles.ts';
import { enterTown } from '../src/game/town.ts';
import { setTileAt, tileAt } from '../src/game/world.ts';
import { newGame } from './helpers.ts';

type Made = ReturnType<typeof newGame>;

/** A key at once: the gem's view closes as soon as it is drawn. */
const closeAtOnce = ({ p }: Made): void => {
  p.waitKey = async () => Pad.A;
};

/** The party out in a world (`level` 0 Britannia, 0xff the Underworld) at (x, y), at noon. */
const outside = (level: number, x: number, y: number, rules: 'modern' | 'story' | 'classic' = 'modern'): Made => {
  const made = newGame();
  const { g } = made;
  g.options.rules = rules;
  Object.assign(g.s, { mapId: 0, level, x, y, hour: 12, minute: 0 });
  enterWorld(g);
  for (let i = 1; i < 0x20; i++) actor(g, i).tile = 0;
  closeAtOnce(made);
  return made;
};

/** Every square of the gem's window, with its tile: the 32 by 32 the view draws from the chunks loaded. */
const windowSquares = (made: Made): { x: number; y: number; t: number }[] => {
  const { g } = made;
  const out: { x: number; y: number; t: number }[] = [];
  for (let r = 0; r < 32; r++)
    for (let c = 0; c < 32; c++) {
      const x = (g.s.chunkX + c) & 0xff;
      const y = (g.s.chunkY + r) & 0xff;
      out.push({ x, y, t: tileAt(g, x, y) });
    }
  return out;
};

/** The world's or place's record, copied. */
const record = (made: Made): Uint8Array => {
  const { g } = made;
  if (g.s.mapId === 0) return g.fog.of(g.s.level === 0xff).slice();
  return (g.fog.placeSeen(g.s.mapId, g.s.level) ?? new Uint8Array(g.s.mapId > 32 ? 64 : 1024)).slice();
};

/**
 * What a gem adds to the map: the view looked at once with Classic's rules (what closing it shows from where the party
 * stands, kept as every turn keeps it), then with `rules`; the squares only the second marked.
 */
const gemAdds = async (made: Made, rules: 'modern' | 'story' | 'classic', look: () => Promise<void>): Promise<Set<number>> => {
  const { g } = made;
  g.options.rules = 'classic';
  await look();
  const before = record(made);
  g.options.rules = rules;
  await look();
  const after = record(made);
  const out = new Set<number>();
  for (let i = 0; i < after.length; i++) if (after[i] && !before[i]) out.add(i);
  return out;
};
const lookGem = (made: Made) => () => viewGem(made.g, made.g.s.x, made.g.s.y);
const at = (x: number, y: number): number => (y & 0xff) * 256 + (x & 0xff);

describe('a View gem keeps the mountains and walls it shows on the map (Modern and Story)', () => {
  it('marks the mountains and peaks in its window in Britannia, and nothing else', async () => {
    const made = outside(0, 232, 216); // the volcanic island, its ranges and lava
    const { g } = made;
    const added = await gemAdds(made, 'modern', lookGem(made));
    const squares = windowSquares(made);
    const solid = squares.filter((q) => q.t === 0x0c || q.t === 0x0d);
    expect(solid.length).toBeGreaterThan(100);
    for (const q of solid) expect(g.fog.seen(false, q.x, q.y)).toBe(true);
    const inWindow = new Set(squares.map((q) => at(q.x, q.y)));
    for (const i of added) {
      expect(inWindow.has(i)).toBe(true);
      expect([0x0c, 0x0d]).toContain(tileAt(g, i & 0xff, i >> 8));
    }
    expect(added.size).toBeGreaterThan(100);
    expect(g.fog.count(true)).toBe(0); // the Underworld's map untouched
  });

  it("keeps the Underworld's rock on the Underworld's map", async () => {
    const made = outside(0xff, 184, 40);
    const { g } = made;
    const added = await gemAdds(made, 'modern', lookGem(made));
    const rock = windowSquares(made).filter((q) => q.t === 0x0c);
    expect(rock.length).toBeGreaterThan(300);
    for (const q of rock) expect(g.fog.seen(true, q.x, q.y)).toBe(true);
    expect(added.size).toBeGreaterThan(300);
    expect(g.fog.count(false)).toBe(0);
  });

  it('marks as much in Story as in Modern', async () => {
    const made = outside(0, 232, 216);
    expect((await gemAdds(made, 'story', lookGem(made))).size).toBeGreaterThan(100);
  });

  it('marks nothing more in Classic, as 1988 kept no map', async () => {
    const made = outside(0, 232, 216);
    expect((await gemAdds(made, 'classic', lookGem(made))).size).toBe(0);
  });

  it("never marks a place's square, nor the castle's picture round it, so a gem finds no place", async () => {
    // Lord British's castle, drawn in six squares about its gate: none of them kept.
    const made = outside(0, 86, 112);
    setTileAt(made.g, 70, 100, 0x0c); // and a mountain in the same window, which is kept
    const added = await gemAdds(made, 'modern', lookGem(made));
    const squares = windowSquares(made);
    const castle = squares.filter((q) => q.t >= 0x3a && q.t <= 0x3f);
    expect(castle.length).toBe(6);
    for (const q of castle) expect(added.has(at(q.x, q.y))).toBe(false);
    expect([...added]).toEqual([at(70, 100)]);
  });
});

describe("a View gem in a town keeps its walls, not what's inside them", () => {
  const inBritain = async (): Promise<Made> => {
    const made = newGame();
    const { g } = made;
    Object.assign(g.s, { mapId: 1, level: 0, x: 15, y: 30, hour: 12 });
    await enterTown(g, true);
    closeAtOnce(made);
    return made;
  };
  const KEPT = new Set([0x4a, 0x4b, 0x4d, 0x4f, 0x50, 0x51, 0x52, 0x53, 0x54, 0x55, 0x56, 0x57]);
  /** A wall square well away from the party, for the tests that change one. */
  const farWall = (made: Made): [number, number] => {
    for (let y = 0; y < 12; y++) for (let x = 0; x < 32; x++) if (tileAt(made.g, x, y) === T.Wall) return [x, y];
    throw new Error('no wall');
  };

  it('marks walls, battlements, arrow slits and windows; not floors, doors, roofs or anything else', async () => {
    const made = await inBritain();
    const { g } = made;
    const added = await gemAdds(made, 'modern', lookGem(made));
    let walls = 0;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const t = tileAt(g, x, y);
        if (KEPT.has(t)) {
          walls++;
          expect(g.fog.placeSeen(1, 0)![y * 32 + x], `${x},${y} tile ${t.toString(16)}`).toBe(1);
        } else expect(added.has(y * 32 + x), `${x},${y} tile ${t.toString(16)}`).toBe(false);
      }
    expect(walls).toBeGreaterThan(200);
  });

  it('leaves a hidden door a gap in the wall', async () => {
    const made = await inBritain();
    const [x, y] = farWall(made);
    setTileAt(made.g, x, y, T.HiddenDoor);
    const added = await gemAdds(made, 'modern', lookGem(made));
    expect(added.has(y * 32 + x)).toBe(false);
    expect(added.has(y * 32 + x + 1) || added.has(y * 32 + x - 1) || added.has((y + 1) * 32 + x)).toBe(true);
  });

  it('leaves a hidden door found (a door now) unmarked, as any door', async () => {
    const made = await inBritain();
    const [x, y] = farWall(made);
    setTileAt(made.g, x, y, T.DoorB9);
    const added = await gemAdds(made, 'modern', lookGem(made));
    expect(added.has(y * 32 + x)).toBe(false);
  });

  it('marks nothing more in Classic', async () => {
    const made = await inBritain();
    expect((await gemAdds(made, 'classic', lookGem(made))).size).toBe(0);
  });
});

describe('a View gem in a dungeon keeps the walls of the passages it reaches', () => {
  /** A level of rock with a passage, a fountain on it, a hidden door off its end and a passage behind that. */
  const level = (): Made => {
    const made = newGame();
    const { g } = made;
    Object.assign(g.s, { mapId: 0x21, level: 2, x: 2, y: 2, facing: 1, d58a6: 0, d58a7: 0 }); // in the dark: nothing seen by walking
    g.s.dungeon.fill(0xb0);
    const cell = (x: number, y: number, v: number): void => {
      g.s.dungeon[2 * 0x40 + y * 8 + x] = v;
    };
    for (let x = 2; x <= 4; x++) cell(x, 2, 0x00);
    cell(3, 2, 0x50); // a fountain
    cell(5, 2, 0xd0); // a hidden door
    cell(6, 2, 0x00); // and the passage behind it, unreached
    closeAtOnce(made);
    return made;
  };
  const lookDungeon = (made: Made) => () => dungeonView(made.g);

  it('marks the rock round what it reaches; not the passage, the fountain, the hidden door or beyond it', async () => {
    const made = level();
    const added = await gemAdds(made, 'modern', lookDungeon(made));
    const cell = (x: number, y: number): boolean => added.has(y * 8 + x);
    expect(cell(2, 1)).toBe(true); // the rock above the passage
    expect(cell(4, 3)).toBe(true); // and below it
    expect(cell(1, 2)).toBe(true); // and at its end
    expect(cell(2, 2)).toBe(false); // the passage itself
    expect(cell(3, 2)).toBe(false); // the fountain
    expect(cell(5, 2)).toBe(false); // the hidden door, a gap in the rock
    expect(cell(7, 2)).toBe(false); // rock past the hidden door: the gem never reached it
    expect(cell(0, 6)).toBe(false); // nor the far side of the level
  });

  it('marks nothing more in Classic', async () => {
    const made = level();
    expect((await gemAdds(made, 'classic', lookDungeon(made))).size).toBe(0);
  });
});
