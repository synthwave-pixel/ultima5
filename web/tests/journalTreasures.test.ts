import { describe, expect, it } from 'vitest';
import type { Game } from '../src/game/game.ts';
import { journalTop } from '../src/game/journal.ts';
import { journeyOnward } from '../src/game/run.ts';
import { UNIQUE_FINDS } from '../src/game/ultima5Objects.ts';
import { newGame } from './helpers.ts';

const treasures = (g: Game) => journalTop(g).find((l) => l.label.startsWith('Treasures'))!;
const found = (g: Game, i: number): void => {
  g.s.d585c[i >> 3] |= 1 << (i & 7);
};

/** The one-of-a-kind hidden finds (UNIQUE_FINDS), on a journal page of their own: optional, for the completionist. */
describe('the Treasures page', () => {
  it('says the treasures are optional, and counts all sixteen', () => {
    const { g } = newGame();
    journeyOnward(g);
    const t = treasures(g);
    expect(t.label).toMatch(/Treasures\s+0\/16$/);
    expect(t.about).toMatch(/optional/i);
    expect(t.open!.title).toBe('Treasures');
    expect(t.open!.lines).toHaveLength(6);
    for (const l of t.open!.lines) expect(l.label.trim()).toBe('Mystery...');
  });

  it('names each find once found, the Mystic arms counted out of six', () => {
    const { g } = newGame();
    journeyOnward(g);
    found(g, 0); // a Mystic Armour (the evens 0x00-0x0a)
    found(g, 2);
    found(g, 1); // a Mystic Sword (the odds 0x01-0x0b)
    found(g, 0x10); // the Sword of Chaos
    const t = treasures(g);
    expect(t.label).toMatch(/Treasures\s+4\/16$/);
    const [armour, swords, plans, chaos, jeweled, ankh] = t.open!.lines;
    expect(armour.label).toMatch(/^Mystic Armour\s+2\/6$/);
    expect(swords.label).toMatch(/^Mystic Swords\s+1\/6$/);
    expect(chaos.label).toMatch(/^Sword of Chaos\s+found$/);
    expect(chaos.card).toBe('Chaos Sword'); // "Sword of:" on the panel's border, shortened by words
    expect(chaos.about).not.toMatch(/\bhis\b/); // the wielder may be any of the party
    for (const l of [plans, jeweled, ankh]) expect(l.label.trim()).toBe('Mystery...');
  });

  it('counts every unique find, and nothing else hidden', () => {
    const { g } = newGame();
    journeyOnward(g);
    for (let i = 0; i < 0x71; i++) if (!UNIQUE_FINDS.has(i)) found(g, i);
    expect(treasures(g).label).toMatch(/Treasures\s+0\/16$/);
    for (const i of UNIQUE_FINDS) found(g, i);
    const t = treasures(g);
    expect(t.label).toMatch(/Treasures\s+16\/16$/);
    for (const l of t.open!.lines) expect(l.label).not.toMatch(/Mystery/);
  });

  it("says what the Ankh and the Jeweled Sword are under each rule set, and the plans' toggle", () => {
    const { g } = newGame();
    journeyOnward(g);
    for (const i of [0xc, 0x11, 0x5d]) found(g, i);
    const lines = (): string[] => treasures(g).open!.lines.map((l) => l.about ?? '');
    g.options.rules = 'modern';
    let [, , plans, , jeweled, ankh] = lines();
    expect(plans).toMatch(/double speed; used again, for regular speed/);
    expect(jeweled).toMatch(/dealer pays well/);
    expect(ankh).toMatch(/good deed/);
    g.options.rules = 'classic';
    [, , plans, , jeweled, ankh] = lines();
    expect(plans).toMatch(/double speed; used again, for regular speed/);
    expect(jeweled).toBe('It always hits, and harms no one.');
    expect(ankh).toBe('Worn as an amulet. It holds no power.');
  });
});
