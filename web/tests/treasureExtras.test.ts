import { describe, expect, it } from 'vitest';
import { actor, party } from '../src/game/actors.ts';
import { updateFrame } from '../src/game/frame.ts';
import type { Game } from '../src/game/game.ts';
import { K, Pad } from '../src/game/io.ts';
import { getCommand, searchCommand } from '../src/game/items.ts';
import { useCommand } from '../src/game/magic.ts';
import { enterWorld, outdoorsLoop } from '../src/game/outdoors.ts';
import { journeyOnward } from '../src/game/run.ts';
import type { Rules } from '../src/game/settings.ts';
import { loadLevel } from '../src/game/town.ts';
import { type FakePlatform, newGame } from './helpers.ts';

/** In settlement `mapId` at (x, y), at ten in the morning, under `rules`. */
function inTown(mapId: number, x: number, y: number, rules: Rules): { g: Game; p: FakePlatform } {
  const { g, p } = newGame();
  journeyOnward(g);
  g.options.rules = rules;
  Object.assign(g.s, { mapId, level: 0, x, y, hour: 10, minute: 0, partyTile: 0x1c });
  loadLevel(g, true);
  updateFrame(g);
  return { g, p };
}

/** The Ankh (the port's, Story and Modern): found in Cove, a good deed, once. */
describe('the Ankh, found', () => {
  for (const rules of ['story', 'modern'] as const)
    it(`counts +3 to deeds, once, under the ${rules} rules`, async () => {
      const { g, p } = inTown(23, 15, 2, rules);
      const was = g.path.pools.deeds;
      p.keys.push(K.Up, K.Enter); // north, by the Avatar
      await searchCommand(g);
      expect(p.log).toMatch(/amulet/i);
      expect(g.path.pools.deeds).toBe(was + 3);
      p.keys.push(K.Up, K.Enter);
      await searchCommand(g); // searched again: nothing more
      expect(g.path.pools.deeds).toBe(was + 3);
    });

  it('counts nothing under the Classic rules', async () => {
    const { g, p } = inTown(23, 15, 2, 'classic');
    const was = g.path.pools.deeds;
    p.keys.push(K.Up, K.Enter);
    await searchCommand(g);
    expect(p.log).toMatch(/amulet/i);
    expect(g.path.pools.deeds).toBe(was);
  });
});

/** Use, on a controller, picking the HMS Cape plans; returns what was printed. */
async function usePlans(g: Game, p: FakePlatform): Promise<string> {
  g.options.input = 'controller';
  const from = p.log.length;
  let calls = 0;
  p.next = () => {
    if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
    const m = g.menuShown;
    if (m?.title !== 'Items') return Pad.B;
    const at = m.labels.findIndex((l) => /plans/i.test(l));
    if (at < 0) throw new Error(`no plans in ${m.labels.join(', ')}`);
    return m.at === at ? Pad.A : m.at < at ? K.Down : K.Up;
  };
  await useCommand(g);
  return p.log.slice(from);
}

/**
 * The HMS Cape plans (the port's, every rule set): taken, they are held and not yet used; Use rigs every ship for
 * double speed and Use again for regular speed, anywhere. 1988 took them already rigged, its Use doing nothing.
 */
describe('the HMS Cape plans', () => {
  for (const rules of ['story', 'modern', 'classic'] as const)
    it(`are taken unrigged under the ${rules} rules`, async () => {
      const { g, p } = inTown(0x15, 15, 3, rules);
      p.keys.push(K.Up, K.Enter);
      await searchCommand(g);
      p.keys.push(K.Up);
      await getCommand(g);
      expect(g.s.hmsCapePlans).not.toBe(0);
      expect(g.s.hmsCapePlans & 0x80).toBe(0);
    });

  for (const rules of ['story', 'modern', 'classic'] as const)
    it(`are rigged by Use and unrigged by Use again, on foot, under the ${rules} rules`, async () => {
      const { g, p } = newGame();
      journeyOnward(g);
      g.options.rules = rules;
      g.s.hmsCapePlans = 1;
      expect(await usePlans(g, p)).toMatch(/double speed/);
      expect(g.s.hmsCapePlans & 0x80).not.toBe(0);
      expect(await usePlans(g, p)).toMatch(/regular speed/);
      expect(g.s.hmsCapePlans & 0x80).toBe(0);
      expect(g.s.hmsCapePlans).not.toBe(0); // still held
    });

  it('leave a saved game that had them rigged rigged', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.s.hmsCapePlans = 0xff; // 1988's taken plans
    expect(await usePlans(g, p)).toMatch(/regular speed/);
    expect(g.s.hmsCapePlans & 0x80).toBe(0);
  });
});

/** A frigate under sail for `polls` polls, the plans rigged or not: its moves and the minutes passed. */
async function sail(rigged: boolean, polls = 120): Promise<{ moves: number; minutes: number }> {
  const { g, p } = newGame();
  Object.assign(g.s, { mapId: 0, level: 0, x: 20, y: 20, hour: 12, minute: 0, day: 1 });
  enterWorld(g);
  for (let i = 1; i < 0x20; i++) actor(g, i).tile = 0;
  Object.assign(party(g), { b5: 200, b7: 0 });
  Object.assign(g.s, { wind: 4, sailing: K.Right, partyTile: 0x21, hmsCapePlans: rigged ? 0x81 : 1 }); // wind behind
  p.sleep = async () => {};
  let moves = 0;
  let [x, y] = [g.s.x, g.s.y];
  let n = 0;
  const poll = p.pollKey.bind(p);
  p.pollKey = () => {
    if (g.s.x !== x || g.s.y !== y) {
      [x, y] = [g.s.x, g.s.y];
      moves++;
    }
    if (++n > polls) throw new Error('enough');
    return poll();
  };
  const at = (): number => (g.s.day - 1) * 1440 + g.s.hour * 60 + g.s.minute;
  const start = at();
  await outdoorsLoop(g).catch((e: Error) => {
    if (!/enough|ran out/.test(e.message)) throw e;
  });
  return { moves, minutes: at() - start };
}

describe('a frigate under sail, the plans rigged or not', () => {
  it('sails at regular speed unrigged and at double speed rigged, playable either way', async () => {
    const regular = await sail(false);
    const double = await sail(true);
    expect(regular.moves).toBeGreaterThan(5);
    expect(double.moves).toBeGreaterThan(5);
    // Rigged, each move takes half the time: the world (and its creatures) half as far along for the same sailing.
    expect(double.minutes / double.moves).toBeLessThan((regular.minutes / regular.moves) * 0.75);
  });
});
