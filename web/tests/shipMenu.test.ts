import { describe, expect, it } from 'vitest';
import { actor, canEnter, clearActors, party } from '../src/game/actors.ts';
import { boardCommand, landNearby, xitCommand, yellCommand } from '../src/game/cmds.ts';
import { updateFrame } from '../src/game/frame.ts';
import type { Game } from '../src/game/game.ts';
import { vehicleAt, vehiclesHere } from '../src/game/objectStores.ts';
import { contextual, fitCommand, playWidth, plainName } from '../src/game/offers.ts';
import { enterWorld, hullDamage } from '../src/game/outdoors.ts';
import { journeyOnward } from '../src/game/run.ts';
import { parseSave, restore, serialize } from '../src/game/ultima5Saves.ts';
import { worldTile } from '../src/game/world.ts';
import { newGame } from './helpers.ts';

const sea = (t: number): boolean => t === 1 || t === 2;

/** Squares of open water with water all round (`open`), or with land beside them, in the order to try. */
function* squares(g: Game, open: boolean): Generator<[number, number]> {
  for (let y = 10; y < 240; y++)
    for (let x = 10; x < 240; x++) {
      if (!sea(worldTile(g, x, y))) continue;
      const round = [worldTile(g, x - 1, y), worldTile(g, x + 1, y), worldTile(g, x, y - 1), worldTile(g, x, y + 1)];
      if (
        open
          ? round.every(sea) && [-2, -1, 1, 2].every((d) => sea(worldTile(g, x + d, y + d)))
          : round.some((t) => !sea(t) && canEnter(g, 0x1c, t))
      )
        yield [x, y];
    }
}

/** Aboard a frigate (`tile`, its sails in it) on open water or beside land, its hull and skiffs, the carpets held. */
function aboard(opts: { tile?: number; open?: boolean; skiffs?: number; carpets?: number; hull?: number } = {}): Game {
  const { g } = newGame();
  journeyOnward(g);
  const open = opts.open ?? true;
  // The first square where the game itself sees land beside the ship, or none (cmds.ts landNearby, from the view).
  for (const [x, y] of squares(g, open)) {
    Object.assign(g.s, { mapId: 0, level: 0, x, y, hour: 12, minute: 0, partyTile: opts.tile ?? 0x25, carpets: opts.carpets ?? 0 });
    clearActors(g);
    enterWorld(g);
    Object.assign(party(g), { tile: g.s.partyTile, anim: g.s.partyTile, b5: opts.hull ?? 80, b7: opts.skiffs ?? 2 });
    g.commandPrompt = 'outdoors';
    g.viewDirty = 1;
    updateFrame(g);
    if (landNearby(g) !== open) return g;
  }
  throw new Error('no such square');
}

/** The command menu's lines for the ship, as contextual gives them: label, and whether it can be chosen. */
const shipLines = (g: Game): [string, boolean][] =>
  contextual(g)
    .filter((it) => /sails|skiff|carpet|X-it/.test(it.label))
    .map((it) => [it.label, it.enabled !== false]);

/**
 * Aboard a frigate, the command menu says what the ship allows now (#58): the sails - Furl while they are up, Hoist
 * while they are down - and how to leave it: by its skiffs, counted as torches and keys are and greyed at none; by a
 * magic carpet, counted, where the party holds one; or plainly, with land beside the ship. Under sail no way off is
 * to be had: X-it says only "Under sail!".
 */
describe("a frigate's lines in the command menu", () => {
  it('Furl sails first while the sails are up, every way off greyed', () => {
    expect(shipLines(aboard({ tile: 0x21, carpets: 1 }))).toEqual([
      ['Furl sails', true],
      ['Launch skiff (x2)', false],
      ['Take carpet (x1)', false],
    ]);
  });

  it('Hoist sails while they are down, the skiffs to be had, counted', () => {
    expect(shipLines(aboard({ tile: 0x25 }))).toEqual([
      ['Hoist sails', true],
      ['Launch skiff (x2)', true],
    ]);
  });

  it('a skiff greyed at none, the carpet offered where there is one', () => {
    expect(shipLines(aboard({ skiffs: 0 }))).toEqual([
      ['Hoist sails', true],
      ['Launch skiff (x0)', false],
    ]);
    expect(shipLines(aboard({ skiffs: 0, carpets: 2 }))).toEqual([
      ['Hoist sails', true],
      ['Launch skiff (x0)', false],
      ['Take carpet (x2)', true],
    ]);
  });

  it('plain X-it with land beside the ship, no skiff or carpet needed', () => {
    expect(shipLines(aboard({ open: false, skiffs: 0, carpets: 1 }))).toEqual([
      ['Hoist sails', true],
      ['X-it', true],
    ]);
    expect(shipLines(aboard({ open: false, tile: 0x21 }))).toEqual([
      ['Furl sails', true],
      ['X-it', false],
    ]);
  });

  it('fit the menu: with a controller as they are, X-it as Disembark; with letters, the brackets let go', () => {
    const g = aboard({ carpets: 1 });
    g.options.input = 'controller';
    for (const it of contextual(g)) expect(fitCommand(plainName(g, it.label), playWidth(g, true)), it.label).toBe(plainName(g, it.label));
    g.options.input = 'letters';
    expect(fitCommand('Launch skiff (x2)', playWidth(g, true))).toBe('Launch skiff x2');
    expect(fitCommand('Take carpet (x1)', playWidth(g, true))).toBe('Take carpet (x1)');
    const land = aboard({ open: false });
    land.options.input = 'controller';
    expect(plainName(land, 'X-it')).toBe('Disembark');
  });

  it('are none of a skiff, a carpet or a horse: plain X-it as ever', () => {
    for (const tile of [0x28, 0x14, 0x10]) {
      const g = aboard({ tile });
      expect(shipLines(g).map(([l]) => l)).toEqual(['X-it']);
    }
  });
});

/** The sails, round and round: Yell turns them, the facing kept, and the menu's line follows. */
describe("a frigate's sails", () => {
  it('Yell hoists and furls them, the ship facing as it did, and the menu says which next', async () => {
    const g = aboard({ tile: 0x26 }); // furled, facing south
    await yellCommand(g);
    expect(g.s.partyTile).toBe(0x22);
    expect(shipLines(g)[0][0]).toBe('Furl sails');
    await yellCommand(g);
    expect(g.s.partyTile).toBe(0x26);
    expect(shipLines(g)[0][0]).toBe('Hoist sails');
  });

  it('are as they were after a save and a load: up, or down', async () => {
    for (const tile of [0x21, 0x25]) {
      const g = aboard({ tile });
      const { g: g2 } = newGame();
      restore(g2, parseSave(JSON.stringify(serialize(g))));
      g2.commandPrompt = 'outdoors';
      updateFrame(g2);
      expect(g2.s.partyTile).toBe(tile);
      expect(shipLines(g2)[0][0]).toBe(tile === 0x21 ? 'Furl sails' : 'Hoist sails');
      expect(party(g2).b7).toBe(2);
    }
  });

  it('X-it under sail says so, and leaves the ship and its skiffs as they are', async () => {
    const g = aboard({ tile: 0x21 });
    await xitCommand(g);
    expect(g.s.partyTile).toBe(0x21);
    expect(party(g).b7).toBe(2);
    expect(vehiclesHere(g)).toEqual([]);
  });
});

/** Leaving the ship and coming back to it: the skiffs and carpets counted out and back in. */
describe('the skiffs and carpets, out and back', () => {
  it('a skiff launched: the party in it, the ship at anchor with one fewer, its hull kept; boarded again, all back', async () => {
    const g = aboard({ skiffs: 2, hull: 64 });
    const [x, y] = [g.s.x, g.s.y];
    await xitCommand(g);
    expect(g.s.partyTile & 0xfc).toBe(0x28);
    const ship = vehicleAt(g, x, y, 0)!;
    expect([ship.kind, ship.tile, ship.hull, ship.skiffs]).toEqual(['frigate', 0x25, 64, 1]);
    expect(shipLines(g).map(([l]) => l)).toEqual(['X-it']); // in the skiff
    await boardCommand(g);
    expect([g.s.partyTile, party(g).b5, party(g).b7]).toEqual([0x25, 64, 2]);
    expect(vehiclesHere(g)).toEqual([]);
    expect(shipLines(g)[1]).toEqual(['Launch skiff (x2)', true]);
  });

  it('the last skiff launched leaves none aboard, and the menu says so on boarding back', async () => {
    const g = aboard({ skiffs: 1 });
    await xitCommand(g);
    expect(vehicleAt(g, g.s.x, g.s.y, 0)!.skiffs).toBe(0);
    // Back aboard, the skiff with it.
    await boardCommand(g);
    expect(party(g).b7).toBe(1);
  });

  it('a carpet taken though there are skiffs: the carpets one fewer, the ship keeping its skiffs; boarded again, the carpet back', async () => {
    const g = aboard({ skiffs: 2, carpets: 1 });
    const [x, y] = [g.s.x, g.s.y];
    g.xitPreset = 'carpet';
    await xitCommand(g);
    expect(g.s.partyTile & 0xfe).toBe(0x14);
    expect(g.s.carpets).toBe(0);
    expect(vehicleAt(g, x, y, 0)!.skiffs).toBe(2);
    expect(g.xitPreset).toBeNull(); // one X-it only
    await boardCommand(g);
    expect([g.s.partyTile, g.s.carpets, party(g).b7]).toEqual([0x25, 1, 2]);
  });

  it('X-it alone takes a skiff before a carpet, as 1988 does', async () => {
    const g = aboard({ skiffs: 1, carpets: 1 });
    await xitCommand(g);
    expect(g.s.partyTile & 0xfc).toBe(0x28);
    expect(g.s.carpets).toBe(1);
  });

  it('the carpet asked for with land beside the ship: the party steps off, the carpet kept', async () => {
    const g = aboard({ open: false, carpets: 1 });
    g.xitPreset = 'carpet';
    await xitCommand(g);
    expect(g.s.partyTile).toBe(0x1c);
    expect(g.s.carpets).toBe(1);
  });

  it('no skiff and no carpet on open water: nothing leaves, and nothing is counted', async () => {
    const g = aboard({ skiffs: 0 });
    await xitCommand(g);
    expect([g.s.partyTile, party(g).b7, g.s.carpets]).toEqual([0x25, 0, 0]);
    expect(vehiclesHere(g)).toEqual([]);
  });
});

/** A ship sunk: the party into a skiff, else onto a carpet, as 1988 has it - the counts going with it. */
describe('a ship sunk', () => {
  const sink = async (g: Game): Promise<void> => {
    party(g).b5 = 1;
    g.random = (_lo: number, hi: number) => hi; // the hull's worst, and the carpet's second tile
    await hullDamage(g);
  };

  it('puts the party in a skiff where there is one, facing as the ship did', async () => {
    const g = aboard({ tile: 0x26, skiffs: 1 });
    await sink(g);
    expect(g.s.partyTile).toBe(0x2a);
    expect(shipLines(g).map(([l]) => l)).toEqual(['X-it']);
  });

  it('on a carpet where there is no skiff, the carpets one fewer', async () => {
    const g = aboard({ skiffs: 0, carpets: 2 });
    await sink(g);
    expect(g.s.partyTile & 0xfe).toBe(0x14);
    expect(g.s.carpets).toBe(1);
  });
});

/** The party's own record of its ship, kept apart from the creatures' (#69): its skiffs are not a creature's target. */
describe("the ship's skiffs", () => {
  it('are kept on the party, apart from the creatures that fight near it', () => {
    const g = aboard({ skiffs: 2 });
    actor(g, 3).b7 = 0xff; // a creature's target, as a fight sets it
    expect(party(g).b7).toBe(2);
  });
});

/** Through the command menu itself, as a controller has it: the lines shown, and Take carpet chosen and carried out. */
describe("a frigate's command menu, with a controller", () => {
  it('shows the sails and the ways off once each - no Yell or Disembark beside them - and Take carpet takes the carpet', async () => {
    const { K, Pad } = await import('../src/game/io.ts');
    const { commandMenu } = await import('../src/game/offers.ts');
    const g = aboard({ skiffs: 2, carpets: 1 });
    g.options.input = 'controller';
    const p = g.p as unknown as { next: () => number | undefined };
    let offered: string[] = [];
    p.next = () => {
      const m = g.menuShown!;
      offered = [...m.labels];
      const want = m.labels.indexOf('Take carpet (x1)');
      return m.at === want ? Pad.A : K.Down;
    };
    const key = await commandMenu(g);
    expect(offered.slice(0, 3)).toEqual(['Hoist sails', 'Launch skiff (x2)', 'Take carpet (x1)']);
    expect(offered.filter((l) => /^(Yell|Disembark|Launch skiff|Hoist sails)/.test(l))).toEqual(['Hoist sails', 'Launch skiff (x2)']);
    expect(key).toBe('X'.charCodeAt(0));
    await xitCommand(g);
    expect(g.s.partyTile & 0xfe).toBe(0x14);
    expect([g.s.carpets, vehicleAt(g, g.s.x, g.s.y, 0)!.skiffs]).toEqual([0, 2]);
  });
});
