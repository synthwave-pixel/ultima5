import { describe, expect, it } from 'vitest';
import { K, Pad } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { merchant } from '../src/game/shops.ts';
import { newGame, keys } from './helpers.ts';

/**
 * Selling several at once at the arms dealer (shops.ts sellOne, discussion #66): with three or more of a thing the
 * dealer buys in the pack, the offer asks how many instead of Deal?, on the dial the rations and reagents use (or
 * typed, by keyboard), each at the one price the dealer named. Two or fewer, and what the dealer will not buy,
 * are as in 1988.
 */
const LONG_SWORD = 0x1e;
const ARROWS = 0x1b;
const GLASS_SWORD = 0x27;
const JEWELED_SWORD = 0x28;

interface Sold {
  dials: string[][];
  gold: number;
  held: number;
  log: string;
  deals: number;
}

/** At the first arms dealer by controller, with `count` of `item` and `gold`: Sell, the item, `dial` on any dial. */
async function sell(
  item: number,
  count: number,
  dial: number[],
  gold = 100,
  rules: 'story' | 'modern' | 'classic' = 'modern',
): Promise<Sold & { int: number }> {
  const { g, p } = newGame();
  journeyOnward(g);
  g.options.rules = rules;
  const s = g.s;
  g.options.input = 'controller';
  s.mapId = g.data.bytes(0x23ca, 16)[0];
  s.townAir = 0xff;
  s.gold = gold;
  s.equipment.fill(0);
  s.equipment[item] = count;
  const dials: string[][] = [];
  const keysLeft = [...dial, Pad.A];
  let state: 'ask' | 'offered' | 'done' = 'ask';
  let deals = 0;
  let budget = 300;
  p.next = () => {
    if (--budget < 0) throw new Error(`ran out of keys: ${p.log.replace(/\s+/g, ' ').slice(-200)}`);
    const m = g.menuShown;
    if (!m) return Pad.A;
    const go = (i: number): number => (m.at === i ? Pad.A : m.at < i ? K.Down : K.Up);
    if (m.title === 'How many?') {
      dials.push([...m.labels]);
      state = 'done';
      return keysLeft.shift() ?? Pad.A;
    }
    if (m.title === 'Sell') {
      if (state !== 'ask') return Pad.B;
      state = 'offered';
      return Pad.A;
    }
    const at = m.labels.findIndex((l) => /^sell/i.test(l));
    if (at >= 0) return state === 'ask' ? go(at) : Pad.B;
    if (m.labels.includes('Yes')) {
      deals++;
      state = 'done';
      return go(m.labels.indexOf('Yes'));
    }
    return Pad.B;
  };
  await merchant(g, 0x81);
  const int = Math.max(...s.members.slice(0, s.partySize).map((m) => m.int));
  return { dials, gold: s.gold, held: s.equipment[item], log: p.log.replace(/\s+/g, ' '), deals, int };
}

const eachOf = (d: string[]): number => Number(/Each: (\d+)gp/.exec(d[1])![1]);

describe('selling several at once', () => {
  it('asks how many when three or more are held, each at the price named, saying what it comes to', async () => {
    const { dials, gold, held, deals } = await sell(LONG_SWORD, 10, [K.Up, K.Up, K.Up, K.Up]);
    expect(deals).toBe(0); // no Deal? asked
    const each = eachOf(dials[0]);
    expect(each).toBeGreaterThan(0);
    expect(dials[0]).toEqual(['1', `Each: ${each}gp`, `Sells for ${each}gp`, 'Held: 10 -> 9']);
    expect(dials.at(-1)).toEqual(['5', `Each: ${each}gp`, `Sells for ${5 * each}gp`, 'Held: 10 -> 5']);
    expect(gold).toBe(100 + 5 * each);
    expect(held).toBe(5);
  });

  it('asks Deal? for one at a time with two or fewer, as 1988 does', async () => {
    const { dials, held, deals } = await sell(LONG_SWORD, 2, []);
    expect(dials).toEqual([]);
    expect(deals).toBe(1);
    expect(held).toBe(1);
  });

  it('goes no higher than the number held', async () => {
    const { dials, held } = await sell(LONG_SWORD, 3, [K.Right, K.Right]);
    expect(dials.at(-1)![0]).toBe('3');
    expect(held).toBe(0);
  });

  it('goes no higher than the gold the party can hold, to 9999', async () => {
    const probe = eachOf((await sell(LONG_SWORD, 10, [K.Down])).dials[0]);
    const room = 2 * probe + 1; // two swords' worth of room, and a little over
    const { dials, gold, held } = await sell(LONG_SWORD, 10, [K.Right, K.Right], 9999 - room);
    expect(dials.at(-1)![0]).toBe('2');
    expect(gold).toBe(9999 - 1);
    expect(held).toBe(8);
  });

  it('sells nothing for none dialled', async () => {
    const { gold, held } = await sell(LONG_SWORD, 10, [K.Down]);
    expect(gold).toBe(100);
    expect(held).toBe(10);
  });

  it('keeps the dealer refusing ammunition and what has no price, with no dial', async () => {
    const arrows = await sell(ARROWS, 20, []);
    expect(arrows.dials).toEqual([]);
    expect(arrows.held).toBe(20);
    expect(arrows.log).toContain('used ammunition');
    const glass = await sell(GLASS_SWORD, 5, []);
    expect(glass.dials).toEqual([]);
    expect(glass.held).toBe(5);
    expect(glass.log).toContain('cannot buy');
  });

  it('takes the number typed, by keyboard', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    const s = g.s;
    s.mapId = g.data.bytes(0x23ca, 16)[0];
    s.townAir = 0xff;
    s.gold = 100;
    s.equipment.fill(0);
    s.equipment[LONG_SWORD] = 12;
    let asked = false;
    let budget = 300;
    p.next = () => {
      if (--budget < 0) throw new Error(`ran out of keys: ${p.log.replace(/\s+/g, ' ').slice(-200)}`);
      const log = p.log.replace(/\s+/g, ' ');
      if (!asked && /How many\?" $/.test(log)) {
        asked = true;
        p.keys.push(...keys('7'), K.Enter);
        return p.keys.shift()!;
      }
      if (!/Sell \S/.test(log.slice(log.lastIndexOf('Buy')))) return 0x53; // S
      if (!asked) return K.Enter; // the long sword, the only thing held
      return K.Escape;
    };
    await merchant(g, 0x81);
    expect(asked).toBe(true);
    expect(s.equipment[LONG_SWORD]).toBe(5);
    expect(s.gold).toBeGreaterThan(100);
  });
});

/** The Jeweled Sword (the port's, Story and Modern): a dealer buys it as a sword at twice a Long Sword's price, 140. */
describe('the Jeweled Sword, sold', () => {
  for (const rules of ['story', 'modern'] as const)
    it(`is bought at twice a Long Sword's price under the ${rules} rules`, async () => {
      const { gold, held, deals, int } = await sell(JEWELED_SWORD, 1, [], 100, rules);
      expect(deals).toBe(1);
      expect(held).toBe(0);
      expect(gold).toBe(100 + Math.trunc((int * 140 * 3) / 100) + 1);
    });

  it('is refused under the Classic rules, as 1988 refuses it', async () => {
    const { gold, held, log } = await sell(JEWELED_SWORD, 1, [], 100, 'classic');
    expect(held).toBe(1);
    expect(gold).toBe(100);
    expect(log).toContain('cannot buy');
  });
});
