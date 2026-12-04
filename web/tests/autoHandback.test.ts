import { describe, expect, it } from 'vitest';
import { autoKey } from '../src/game/autocombat.ts';
import { CF } from '../src/game/game.ts';
import { K } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * Auto combat handing the fight back says why (autocombat.ts handBack), and is not handed back for a fight that is
 * going somewhere: a foe hurt counts, though more have come since (discussion #97).
 */
describe('auto combat handing back', () => {
  /** The Avatar (and, with `two`, Shamino) beside a foe of 50 hit points that is never hurt. */
  const fight = (two = false) => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.s.mapId = 0xff;
    g.options.autoCombat = 'all';
    g.commandPrompt = 'combat';
    g.s.combatTurn = 0;
    g.s.crosshair = 0;
    for (const c of g.combat) c.flags = 0;
    Object.assign(g.combat[0], { who: 0, x: 5, y: 5, flags: CF.Player, actor: 1 });
    if (two) Object.assign(g.combat[1], { who: 1, x: 5, y: 6, flags: CF.Player, actor: 3 });
    Object.assign(g.combat[8], { who: 0x30, x: 6, y: 5, flags: CF.Monster, hp: 50, actor: 2 });
    return { g, log: () => p.log };
  };

  it('says the fight went nowhere', async () => {
    const { g, log } = fight();
    for (let turn = 0; turn < 100 && !g.autoHeld; turn++) await autoKey(g);
    expect(g.autoHeld).toBe(true);
    expect(log()).toMatch(/\(Auto: no\s+progress\)/);
  });

  it('counts a foe hurt as the fight going somewhere, though another foe has joined it since', async () => {
    const { g } = fight();
    for (let turn = 0; turn < 10; turn++) await autoKey(g);
    // A daemon gated in, or a copy split off: the foes' total is up on any turn before.
    Object.assign(g.combat[9], { who: 0x30, x: 9, y: 9, flags: CF.Monster, hp: 50, actor: 4 });
    for (let turn = 0; turn < 120; turn++) {
      await autoKey(g);
      if (turn % 5 === 0) g.combat[8].hp--;
    }
    expect(g.autoHeld).toBe(false);
  });

  it('waits rounds, not turns: two members are given twice the turns one is', async () => {
    const heldAfter = async (two: boolean): Promise<number> => {
      const { g } = fight(two);
      let turns = 0;
      while (!g.autoHeld && turns < 400) {
        g.s.combatTurn = two ? turns % 2 : 0;
        await autoKey(g);
        turns++;
      }
      return turns;
    };
    const one = await heldAfter(false);
    const both = await heldAfter(true);
    expect(both).toBeGreaterThanOrEqual(2 * one - 2);
  });

  it('does not take a dungeon room whose foes are all unseen for won', async () => {
    const { g, log } = fight();
    g.s.combatFlags = 0x80; // a dungeon room
    g.combat[8].flags |= CF.Invisible;
    expect(await autoKey(g)).toBe(K.Space);
    expect(g.autoHeld).toBe(false);
    expect(log()).not.toMatch(/Auto:/);
  });

  it('says the room is won, its way out the player’s', async () => {
    const { g, log } = fight();
    g.s.combatFlags = 0x80;
    g.combat[8].flags = 0;
    expect(await autoKey(g)).toBe(0);
    expect(g.autoHeld).toBe(true);
    expect(log()).toMatch(/\(Auto: room\s+won\)/);
  });
});

/**
 * A foe on the member's own square - an invisible ghost walked onto, come back (what cannot be seen does not block,
 * as in 1988), or a swarm set down together - cannot be struck from it: auto combat steps off rather than aim at its
 * own square till it gives up ("can't aim").
 */
describe('auto combat sharing a square with a foe', () => {
  const shared = () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.s.mapId = 0xff;
    g.options.autoCombat = 'all';
    g.commandPrompt = 'combat';
    Object.assign(g.s, { combatTurn: 0, crosshair: 0 });
    for (const c of g.combat) c.flags = 0;
    Object.assign(g.combat[0], { who: 0, x: 5, y: 5, flags: CF.Player, actor: 1 });
    Object.assign(g.combat[8], { who: 0x17, x: 5, y: 5, flags: CF.Monster, hp: 19, actor: 2 }); // a ghost, here
    return { g, log: () => p.log };
  };

  it('steps off the square', async () => {
    const { g } = shared();
    expect([K.Up, K.Right, K.Down, K.Left]).toContain(await autoKey(g));
  });

  it('never looses at its own square, with the crosshair up on it: it backs out, and then steps off', async () => {
    const { g, log } = shared();
    Object.assign(g.s, { crosshair: 1, crossX: 5, crossY: 5, weapon: 0x1a });
    expect(await autoKey(g)).toBe(K.Escape);
    g.s.crosshair = 0; // the aim put away, as Escape does
    expect([K.Up, K.Right, K.Down, K.Left]).toContain(await autoKey(g));
    expect(g.autoHeld).toBe(false);
    expect(log()).not.toMatch(/can't\s+aim/);
  });
});
