import { describe, expect, it } from 'vitest';
import { autoTorch } from '../src/game/cmds.ts';
import { Pad } from '../src/game/io.ts';
import { useCommand } from '../src/game/magic.ts';
import { passTime } from '../src/game/time.ts';
import { parseSave, restore, serialize } from '../src/game/ultima5Saves.ts';
import { itemLabel } from '../src/game/zstats.ts';
import { newGame } from './helpers.ts';

/** Torches' place in Use's list (the port's, after the 1988 items). */
const TORCHES = 0x26;

/** A party out of doors at `hour`, holding only torches (`n` of them). */
function withTorches(n = 3, hour = 22): ReturnType<typeof newGame> {
  const game = newGame();
  const s = game.g.s;
  s.mapId = 0;
  s.level = 0;
  s.scrolls.fill(0);
  s.potions.fill(0);
  Object.assign(s, { torches: n, hour, minute: 0, d58a6: 0, d58a7: 0, pocketWatch: 0, spyglasses: 0, sextants: 0 });
  s.carpets = s.skullKeys = s.amulet = s.crown = s.sceptre = s.blackBadge = s.sandalwoodBox = s.hmsCapePlans = 0;
  s.shards.fill(0);
  s.moonstoneHeld.fill(0);
  passTime(game.g, 0);
  return game;
}

/** Use, on a controller, picking the first thing held; returns what was printed. */
async function useFirst(game: ReturnType<typeof newGame>): Promise<string> {
  const { g, p } = game;
  g.options.input = 'controller';
  const from = p.log.length;
  let calls = 0;
  p.next = () => {
    if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
    return g.menuShown?.title === 'Items' ? Pad.A : Pad.B;
  };
  await useCommand(g);
  return p.log.slice(from);
}

/**
 * Torches readied (the port's, as the pocket watch is worn): Use on the torches readies them, and while they are the
 * party lights a new one, saying so as Ignite torch does, whenever it is in the dark with nothing alight - out of doors
 * or in a towne once night has shrunk the light to the squares about the party, in a dungeon whenever it is dark.
 */
describe('torches readied', () => {
  it('are readied by Use, and put away by Use again', async () => {
    const game = withTorches(3, 12);
    const on = await useFirst(game);
    expect(on).toMatch(/Torch readied!/);
    expect(game.g.torchReady).toBe(true);
    expect(itemLabel(game.g, TORCHES, 0x55, 0xff, 3).label).toMatch(/Torches x3 \(readied\)/);
    const off = await useFirst(game);
    expect(off).toMatch(/Removed!/);
    expect(game.g.torchReady).toBe(false);
  });

  it('light one at night, out of doors, with nothing alight', async () => {
    const { g, p } = withTorches(3, 22);
    g.torchReady = true;
    await autoTorch(g);
    expect(p.log).toMatch(/Ignite torch!/);
    expect([g.s.torches, g.s.d58a7]).toEqual([2, 0xf0]);
    expect(g.s.light).toBeGreaterThanOrEqual(10);
  });

  it('light none by day, nor at dusk before the light has shrunk to the least', async () => {
    for (const [hour, minute] of [
      [12, 0],
      [19, 0],
    ]) {
      const { g, p } = withTorches(3, hour);
      g.s.minute = minute;
      passTime(g, 0);
      g.torchReady = true;
      await autoTorch(g);
      expect(p.log).not.toMatch(/Ignite torch!/);
      expect(g.s.torches).toBe(3);
    }
  });

  it('light none while a light spell or a torch burns, and one once both are out', async () => {
    const { g } = withTorches(3, 22);
    g.torchReady = true;
    g.s.d58a6 = 1;
    passTime(g, 0);
    await autoTorch(g);
    expect(g.s.torches).toBe(3);
    passTime(g, 1); // the spell out
    await autoTorch(g);
    expect(g.s.torches).toBe(2);
    await autoTorch(g); // the torch burning
    expect(g.s.torches).toBe(2);
  });

  it('light one in a dark dungeon at any hour', async () => {
    const { g, p } = withTorches(3, 12);
    Object.assign(g.s, { mapId: 0x21, level: 0 });
    g.torchReady = true;
    await autoTorch(g);
    expect(p.log).toMatch(/Ignite torch!/);
    expect(g.s.torches).toBe(2);
  });

  it('light none unless readied', async () => {
    const { g } = withTorches(3, 22);
    await autoTorch(g);
    expect(g.s.torches).toBe(3);
  });

  it('with none left, say so once and are no longer readied', async () => {
    const { g, p } = withTorches(0, 22);
    g.torchReady = true;
    await autoTorch(g);
    expect(p.log).toMatch(/Ignite torch!\s*None owned!/);
    expect(g.torchReady).toBe(false);
    const from = p.log.length;
    await autoTorch(g);
    expect(p.log.slice(from)).toBe('');
  });

  it('are kept readied in a save', () => {
    const { g } = withTorches(3, 22);
    g.torchReady = true;
    const saved = JSON.stringify(serialize(g));
    const { g: h } = newGame();
    restore(h, parseSave(saved));
    expect(h.torchReady).toBe(true);
  });
});
