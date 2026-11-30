import { describe, expect, it } from 'vitest';
import { ringVanishes } from '../src/game/combat.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/** A ring of invisibility or regeneration may vanish as a fight begins: the log says whose, and which (#90). */
describe('a ring vanishing', () => {
  it('says whose ring it was and which, and takes it off them', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    const m = g.s.members[1];
    m.equips[4] = 0x2c; // the Ring of Regeneration
    await ringVanishes(g, 1, 0x2c);
    expect(m.equips[4]).toBe(0xff);
    expect(p.log.replace(/\s+/g, ' ')).toContain(`${m.name}'s Ring of Regeneration has vanished!`);
  });
});
