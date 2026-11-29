import { describe, expect, it } from 'vitest';
import { leaveVehicle, placeStore, vehiclesHere } from '../src/game/objectStores.ts';
import { passTime } from '../src/game/time.ts';
import { newGame } from './helpers.ts';

/**
 * #85: a magic carpet left lying in one place comes back to the pack once the party is in another - Britannia, the
 * Underworld, a towne, a dungeon - under the Story and Modern rules (the port's); a fight, a ladder within a place, and
 * the Classic rules leave it where it lies, as 1988 does.
 */
describe('a magic carpet left behind', () => {
  const setup = (rules: 'story' | 'modern' | 'classic') => {
    const { g } = newGame();
    g.options.rules = rules;
    Object.assign(g.s, { mapId: 0, level: 0, x: 80, y: 80, carpets: 0, partyTile: 0x100 });
    leaveVehicle(g, { kind: 'carpet', tile: 0x14, x: 81, y: 80, z: 0, hull: 0, skiffs: 0 });
    return g;
  };

  it('stays where it lies while the party is in the same place', () => {
    const g = setup('modern');
    passTime(g, 2);
    expect(vehiclesHere(g)).toHaveLength(1);
    expect(g.s.carpets).toBe(0);
  });

  it('comes back to the pack once the party is in a towne, under Story and Modern', () => {
    for (const rules of ['story', 'modern'] as const) {
      const g = setup(rules);
      Object.assign(g.s, { mapId: 2, level: 0, x: 15, y: 30 });
      passTime(g, 1);
      expect(g.s.carpets, rules).toBe(1);
      expect(
        placeStore(g, 'surface').vehicles.filter((v) => v.kind === 'carpet'),
        rules,
      ).toEqual([]);
    }
  });

  it('comes back from a towne once the party is out on Britannia, or in the Underworld', () => {
    const g = setup('modern');
    placeStore(g, 'surface').vehicles.length = 0;
    Object.assign(g.s, { mapId: 2, level: 0, x: 15, y: 30 });
    leaveVehicle(g, { kind: 'carpet', tile: 0x14, x: 16, y: 30, z: 0, hull: 0, skiffs: 0 });
    Object.assign(g.s, { mapId: 2, level: 1 }); // up a ladder: the same towne
    passTime(g, 1);
    expect(g.s.carpets).toBe(0);
    Object.assign(g.s, { mapId: 0, level: 0xff, x: 40, y: 40 }); // the Underworld
    passTime(g, 1);
    expect(g.s.carpets).toBe(1);
  });

  it('is left lying under the Classic rules, and through a fight', () => {
    const classic = setup('classic');
    Object.assign(classic.s, { mapId: 2, level: 0 });
    passTime(classic, 1);
    expect(classic.s.carpets).toBe(0);
    const fight = setup('modern');
    Object.assign(fight.s, { mapId: 0xff, level: 0 });
    passTime(fight, 1);
    expect(fight.s.carpets).toBe(0);
    expect(placeStore(fight, 'surface').vehicles).toHaveLength(1);
  });

  it('leaves every other vehicle where it lies', () => {
    const g = setup('modern');
    leaveVehicle(g, { kind: 'horse', tile: 0x10, x: 82, y: 80, z: 0, hull: 0, skiffs: 0 });
    Object.assign(g.s, { mapId: 2, level: 0 });
    passTime(g, 1);
    expect(placeStore(g, 'surface').vehicles.map((v) => v.kind)).toEqual(['horse']);
  });
});
