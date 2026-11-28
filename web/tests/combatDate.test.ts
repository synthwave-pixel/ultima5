import { describe, expect, it } from 'vitest';
import { drawVitals } from '../src/game/frame.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * The map's bottom border in a fight (#63): drawn again with the party's lines, as anywhere else, for the place the
 * fight was entered from - the date, at sea the wind with it, in a dungeon room the way the party faces. It was left
 * as the fight found it, so whatever drew over it in the fight (tuono21: in a forest, on a shore) stayed till the end.
 */
describe("a fight's bottom border", () => {
  const fight = (savedMapId: number, more: Partial<{ partyTile: number; level: number; facing: number; wind: number }> = {}) => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.tileSet = 'standard';
    Object.assign(g.s, { savedMapId, mapId: 0xff, level: 0, partyTile: 0x1c, ...more });
    p.rows[23].fill(' ');
    drawVitals(g);
    return { row: p.rows[23].join(''), s: g.s };
  };

  it('is drawn again with the date, out in Britannia', () => {
    const { row, s } = fight(0);
    expect(row).toContain(`${s.month}-${s.day}-${String(s.year).padStart(3, '0')}`);
    expect(s.mapId).toBe(0xff); // the fight's place left as it was
  });

  it('with the wind, aboard ship', () => {
    const { row } = fight(0, { partyTile: 0x20, wind: 0 });
    expect(row).toMatch(/Calm \d+-\d+-\d{3}/);
  });

  it('with the way the party faces, in a dungeon room', () => {
    const { row } = fight(0x23, { level: 2, facing: 0 });
    expect(row).toMatch(/[A-Za-z]+ \d+-\d+-\d{3}/);
  });
});
