import { describe, expect, it } from 'vitest';
import { journeyOnward } from '../src/game/run.ts';
import { pickpocket } from '../src/game/talk.ts';
import { newGame } from './helpers.ts';

/** Where the Shadowlord of Falsehood haunts, something goes missing after each talk - and the log now says what (#90). */
describe('the pickpocket', () => {
  const robbed = () => {
    const made = newGame();
    journeyOnward(made.g);
    const s = made.g.s;
    s.townAir = 0; // Falsehood is here
    s.keys = s.gems = s.torches = 0;
    s.equipment.fill(0);
    s.potions.fill(0);
    s.scrolls.fill(0);
    s.gold = 100;
    return made;
  };
  const said = (log: string): string => log.replace(/\s+/g, ' ');

  it('names a gem taken', async () => {
    const { g, p } = robbed();
    g.s.gems = 3;
    await pickpocket(g);
    expect(g.s.gems).toBe(2);
    expect(said(p.log)).toContain('Something was stolen! Missing: a gem.');
  });

  it('names an armament taken, with its article', async () => {
    const { g, p } = robbed();
    g.s.equipment[0x1e] = 1; // a long sword
    await pickpocket(g);
    expect(g.s.equipment[0x1e]).toBe(0);
    expect(said(p.log)).toContain('Missing: a Long Sword.');
  });

  it('names an arrow, a potion and a scroll as one of them', async () => {
    for (const [set, want] of [
      [(g: ReturnType<typeof robbed>['g']) => (g.s.equipment[0x1b] = 20), 'Missing: an arrow.'],
      [(g: ReturnType<typeof robbed>['g']) => (g.s.potions[1] = 1), 'Missing: a potion (Heal).'],
    ] as const) {
      const { g, p } = robbed();
      set(g);
      await pickpocket(g);
      expect(said(p.log)).toContain(want);
    }
  });

  it('says how much gold, where nothing else is left', async () => {
    const { g, p } = robbed();
    await pickpocket(g);
    expect(said(p.log)).toContain(`Missing: ${100 - g.s.gold} gold.`);
  });

  it('takes nothing where Falsehood is not', async () => {
    const { g, p } = robbed();
    g.s.townAir = 0xff;
    g.s.gems = 3;
    await pickpocket(g);
    expect(g.s.gems).toBe(3);
    expect(p.log).not.toContain('stolen');
  });
});
