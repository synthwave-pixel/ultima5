import { describe, expect, it } from 'vitest';
import { actor } from '../src/game/actors.ts';
import { autoKey } from '../src/game/autocombat.ts';
import { CF } from '../src/game/game.ts';
import { K } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/** The corpser's kind, and the picture it shows while buried under the ground (combat.ts combatantAt). */
const CORPSER = 0x2d;
const BURIED = 0xf4;

/** A fight on auto combat (All) in the open: the Avatar at (5, 5), a corpser buried beside it at (6, 5). */
const fight = () => {
  const { g } = newGame();
  journeyOnward(g);
  g.s.mapId = 0xff;
  g.options.autoCombat = 'all';
  g.commandPrompt = 'combat';
  Object.assign(g.s, { combatTurn: 0, crosshair: 0, combatFlags: 0 });
  for (const c of g.combat) c.flags = 0;
  Object.assign(g.combat[0], { who: 0, x: 5, y: 5, flags: CF.Player, actor: 1 });
  Object.assign(g.combat[1], { who: CORPSER, x: 6, y: 5, flags: CF.Monster, hp: 40, actor: 2 });
  actor(g, 2).anim = BURIED;
  return g;
};

describe('auto combat and a corpser under the ground', () => {
  it('does not swing at a buried corpser, which no blow can reach: the turn passed while it is under', async () => {
    const g = fight();
    const keys: number[] = [];
    for (let i = 0; i < 4; i++) keys.push(await autoKey(g));
    expect(keys).not.toContain(0x41);
    expect(keys).toContain(K.Space);
    expect(g.autoHeld).toBe(false);
  });

  it('goes for a foe it can reach, leaving the buried corpser be', async () => {
    const g = fight();
    Object.assign(g.combat[2], { who: 0x30, x: 5, y: 8, flags: CF.Monster, hp: 30, actor: 3 }); // three south
    const key = await autoKey(g);
    expect(key).toBe(K.Down);
  });

  it('strikes the corpser once it has come up', async () => {
    const g = fight();
    actor(g, 2).anim = BURIED + 1; // surfaced: a frame of its own past the buried one, as its blow leaves it
    expect(await autoKey(g)).toBe(0x41);
  });
});
