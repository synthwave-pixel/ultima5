import { describe, expect, it } from 'vitest';
import { passTime } from '../src/game/time.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * A torch and a light spell keep their time through a fight (the port's, discussion #53): a fight passes a minute
 * for every ten turns its fighters take, and a long one - in a dungeon room above all, where a torch lasts two hours
 * - left a torch lit going in out, or nearly, coming out.
 */
describe('a torch and a light spell, in a fight', () => {
  const lit = (mapId: number) => {
    const { g } = newGame();
    journeyOnward(g);
    Object.assign(g.s, { mapId, savedMapId: 0x23, level: 1, hour: 12, minute: 0, d58a7: 100, d58a6: 80 });
    return g;
  };

  it('do not burn down, in the open field or a dungeon room', () => {
    const g = lit(0xff);
    passTime(g, 40);
    expect([g.s.d58a7, g.s.d58a6]).toEqual([100, 80]);
    expect(g.s.minute).toBe(40); // the time goes on, as ever
  });

  it('burn down as ever out of a fight', () => {
    const g = lit(0x23); // in the dungeon, walking
    g.s.d58a6 = 0;
    passTime(g, 40);
    expect(g.s.d58a7).toBe(60);
    g.s.d58a7 = 0;
    g.s.d58a6 = 80;
    passTime(g, 40);
    expect(g.s.d58a6).toBe(40);
  });
});

/**
 * A torch lit under a light spell is held while the spell lasts (the port's): the spell gives the better light, and in
 * 1988 the two burned down together, a torch lit beside a spell spent for nothing.
 */
describe('a torch beside a light spell', () => {
  const lit = (torch: number, spell: number) => {
    const { g } = newGame();
    journeyOnward(g);
    Object.assign(g.s, { mapId: 0x23, savedMapId: 0x23, level: 1, hour: 12, minute: 0, d58a7: torch, d58a6: spell });
    return g;
  };

  it('is held while the spell lasts', () => {
    const g = lit(100, 80);
    passTime(g, 40);
    expect([g.s.d58a7, g.s.d58a6]).toEqual([100, 40]);
  });

  it("burns only the time past the spell's end", () => {
    const g = lit(100, 30);
    passTime(g, 40);
    expect([g.s.d58a7, g.s.d58a6]).toEqual([90, 0]);
  });
});
