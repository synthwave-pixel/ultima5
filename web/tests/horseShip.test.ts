// web/tests/horseShip.test.ts
// A horse never sails off left standing on the water (#94).
import { describe, expect, it } from 'vitest';
import { canEnter, clearActors, party } from '../src/game/actors.ts';
import { boardCommand, landNearby, xitCommand } from '../src/game/cmds.ts';
import { updateFrame } from '../src/game/frame.ts';
import type { Game } from '../src/game/game.ts';
import { leaveVehicle, vehiclesHere } from '../src/game/objectStores.ts';
import { contextual } from '../src/game/offers.ts';
import { enterWorld } from '../src/game/outdoors.ts';
import { journeyOnward } from '../src/game/run.ts';
import { worldTile } from '../src/game/world.ts';
import { newGame } from './helpers.ts';

const sea = (t: number): boolean => t === 1 || t === 2;

/**
 * On a frigate's square of water, riding (`partyTile`): beside land a horse may stand on (`shore`), or out on open
 * water with none about.
 */
function onShip(partyTile: number, shore: boolean): Game {
  const { g } = newGame();
  journeyOnward(g);
  for (let y = 10; y < 240; y++)
    for (let x = 10; x < 240; x++) {
      if (!sea(worldTile(g, x, y))) continue;
      const round = [worldTile(g, x - 1, y), worldTile(g, x + 1, y), worldTile(g, x, y - 1), worldTile(g, x, y + 1)];
      if (shore ? !round.some((t) => canEnter(g, 0x12, t)) : !round.every(sea)) continue;
      Object.assign(g.s, { mapId: 0, level: 0, x, y, hour: 12, minute: 0, partyTile });
      clearActors(g);
      enterWorld(g);
      leaveVehicle(g, { kind: 'frigate', tile: 0x25, x, y, z: 0, hull: 77, skiffs: 2 });
      g.commandPrompt = 'outdoors';
      g.viewDirty = 1;
      updateFrame(g);
      if (landNearby(g) === shore) return g;
    }
  throw new Error('no such square');
}

/** The horses left in the world: where each stands, and whether a horse may stand there. */
const horses = (g: Game): { x: number; y: number; dry: boolean }[] =>
  vehiclesHere(g)
    .filter((v) => v.kind === 'horse')
    .map((v) => ({ x: v.x, y: v.y, dry: canEnter(g, 0x12, worldTile(g, v.x, v.y)) }));

describe('a horse and a ship (#94)', () => {
  it('boards the ship from horseback, the horse left ashore beside it', async () => {
    const g = onShip(0x12, true);
    const { x, y } = g.s;
    expect(contextual(g).some((it) => it.label === 'Board')).toBe(true);
    await boardCommand(g);
    expect([g.s.partyTile, party(g).b5, party(g).b7]).toEqual([0x25, 77, 2]);
    const [horse, ...more] = horses(g);
    expect(more).toEqual([]);
    expect(horse.dry).toBe(true);
    expect(Math.abs(horse.x - x) + Math.abs(horse.y - y)).toBe(1);
  });

  it('a horse X-ited on the ship is left ashore as the ship is boarded', async () => {
    const g = onShip(0x13, true);
    await xitCommand(g);
    await boardCommand(g);
    expect(g.s.partyTile).toBe(0x25);
    const [horse, ...more] = horses(g);
    expect(more).toEqual([]);
    expect(horse.dry).toBe(true);
  });

  it('with no land beside the ship, the horse is let go', async () => {
    const g = onShip(0x12, false);
    await boardCommand(g);
    expect(g.s.partyTile).toBe(0x25);
    expect(horses(g)).toEqual([]);
  });
});
