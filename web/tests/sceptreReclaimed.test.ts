import { describe, expect, it } from 'vitest';
import { reclaimSceptre } from '../src/game/combat.ts';
import { K, Pad } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/** A Shadowlord met with the Sceptre held takes it back, and the game holds until that is read (#90). */
describe('the Sceptre reclaimed', () => {
  for (const [input, key, cue] of [
    ['letters', K.Enter, 'Press Enter'],
    ['controller', Pad.A, 'Press A'],
  ] as const) {
    it(`waits for ${cue.slice(6)} after saying so (${input})`, async () => {
      const { g, p } = newGame();
      journeyOnward(g);
      g.options.input = input;
      g.s.sceptre = 0xff;
      const keys = [K.Space, K.Escape, Pad.B, key];
      let asked = 0;
      p.next = () => {
        asked++;
        return keys.shift();
      };
      await reclaimSceptre(g);
      expect(g.s.sceptre).toBe(0);
      expect(asked).toBe(4); // the others passed over
      const log = p.log.replace(/\s+/g, ' ');
      expect(log).toContain('The Sceptre is reclaimed!');
      expect(log).toContain(cue);
    });
  }

  it('says nothing and waits for nothing without the Sceptre', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.s.sceptre = 0;
    p.next = () => {
      throw new Error('asked for a key');
    };
    await reclaimSceptre(g);
    expect(p.log).not.toContain('reclaimed');
  });
});
