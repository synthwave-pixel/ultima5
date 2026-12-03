import { describe, expect, it } from 'vitest';
import { monsterTurn } from '../src/game/combat.ts';
import { CF } from '../src/game/game.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * A wounded corpser flees under the ground: with the Story and Modern rules it gets away at once wherever the party
 * has not closed every way out to the field's edge (the port's), rather than sit buried at the last of the grass,
 * out of reach and mending, while the party waits. The Classic rules keep 1988's.
 */
describe('a fleeing corpser', () => {
  /** A corpser at (5,5) wounded enough to flee, and members on `around`. */
  const field = (rules: 'modern' | 'story' | 'classic', around: [number, number][], name = 'CORPSERS') => {
    const { g, p } = newGame();
    journeyOnward(g);
    const who = g.data
      .table(0x18b6, 0x30)
      .map((n) => n.trim())
      .indexOf(name);
    g.options.rules = rules;
    g.s.mapId = 0xff;
    g.combatMap.fill(0x05); // grass
    for (const c of g.combat) c.flags = 0;
    around.forEach(([x, y], i) => Object.assign(g.combat[i], { who: i, x, y, flags: CF.Player, actor: i + 1 }));
    Object.assign(g.combat[8], { who, x: 5, y: 5, flags: CF.Monster | CF.F2, hp: 2, actor: 10 });
    g.s.combatTurn = 8;
    return { g, log: () => p.log.replace(/\s+/g, ' ') };
  };
  const ring: [number, number][] = [
    [5, 4],
    [6, 5],
    [5, 6],
    [4, 5],
  ];

  it('gets away at once with a way out to the edge', async () => {
    const { g, log } = field('modern', [[5, 6]]);
    expect(g.combat[8].who).toBe(0x2d);
    await monsterTurn(g);
    expect(g.combat[8].flags).toBe(0);
    expect(log()).toMatch(/escapes!/);
  });

  it('gets away with the Story rules too', async () => {
    const { g } = field('story', [[5, 6]]);
    await monsterTurn(g);
    expect(g.combat[8].flags).toBe(0);
  });

  it('is held, ringed by the party, and stays to fight', async () => {
    const { g, log } = field('modern', ring);
    await monsterTurn(g);
    expect(g.combat[8].flags & CF.Monster).toBeTruthy();
    expect(log()).not.toMatch(/escapes!/);
  });

  it('keeps 1988 with the Classic rules: no getting away from the middle of the field', async () => {
    const { g, log } = field('classic', [[5, 6]]);
    await monsterTurn(g);
    expect(g.combat[8].flags & CF.Monster).toBeTruthy();
    expect(log()).not.toMatch(/escapes!/);
  });

  it('is for corpsers alone: another creature fleeing walks as ever', async () => {
    const { g, log } = field('modern', [[5, 6]], 'ORCS');
    await monsterTurn(g);
    expect(g.combat[8].flags & CF.Monster).toBeTruthy();
    expect(log()).not.toMatch(/escapes!/);
  });
});
