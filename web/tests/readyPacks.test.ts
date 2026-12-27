import { describe, expect, it } from 'vitest';
import { K } from '../src/game/io.ts';
import { cardLines } from '../src/game/readyCard.ts';
import { journeyOnward } from '../src/game/run.ts';
import { tooHeavy } from '../src/game/shopCard.ts';
import { canReady, pickItem, readyFromPack } from '../src/game/zstats.ts';
import { newGame } from './helpers.ts';

const LARGE_SHIELD = 0x05;
const LONG_SWORD = 0x1e;
const GLASS_SWORD = 0x27;
const RING_MAIL = 0x0c; // weighs 6

/** A member of Strength `str` with these on, and a glass sword (weight 5) in the pack. */
function member(str: number, on: Partial<Record<number, number>>) {
  const made = newGame();
  journeyOnward(made.g);
  const s = made.g.s;
  s.equipment.fill(0);
  s.members[1].str = str;
  s.members[1].equips.fill(0xff);
  for (const [k, i] of Object.entries(on)) s.members[1].equips[Number(k)] = i!;
  s.equipment[GLASS_SWORD] = 1;
  return made;
}

/** Readying the glass sword packs what is in its way, the other hand's too where only that lets it be carried (#90). */
describe('Ready packs the other hand where the weight asks it', () => {
  it('puts the shield back to take up the glass sword, and says so', async () => {
    const { g, p } = member(11, { 1: RING_MAIL, 3: LARGE_SHIELD }); // 6 + 3 + 5 = 14: without the shield, 11
    expect(canReady(g, 1, GLASS_SWORD)).toBe(true);
    expect(tooHeavy(g, 1, GLASS_SWORD)).toBe(false);
    expect(cardLines(g, 1, GLASS_SWORD).foot).not.toContain('Too heavy');
    const told: number[] = [];
    expect(await readyFromPack(g, 1, GLASS_SWORD, (at) => told.push(at))).toBe(true);
    expect(told).toEqual([]);
    const e = g.s.members[1].equips;
    expect(e.includes(GLASS_SWORD)).toBe(true);
    expect(e.includes(LARGE_SHIELD)).toBe(false);
    expect(e[1]).toBe(RING_MAIL); // armour is never packed for it
    expect(g.s.equipment[LARGE_SHIELD]).toBe(1);
    expect(p.log.replace(/\s+/g, ' ')).toContain('Glass Sword equipped. Large Shield unequipped.');
  });

  it('puts back the sword in hand and the shield both, the sword first', async () => {
    const { g, p } = member(5, { 2: LONG_SWORD, 3: LARGE_SHIELD });
    expect(await readyFromPack(g, 1, GLASS_SWORD, () => {})).toBe(true);
    expect([...g.s.members[1].equips].filter((i) => i !== 0xff)).toEqual([GLASS_SWORD]);
    expect(p.log.replace(/\s+/g, ' ')).toContain('Glass Sword equipped. Long Sword unequipped. Large Shield unequipped.');
  });

  it('says nothing more where nothing was in the way', async () => {
    const { g, p } = member(20, {});
    expect(await readyFromPack(g, 1, GLASS_SWORD, () => {})).toBe(true);
    expect(p.log).not.toContain('equipped');
  });

  it('changes nothing where even empty hands could not carry it', async () => {
    const { g } = member(10, { 1: RING_MAIL, 3: LARGE_SHIELD }); // 6 + 5 = 11 with the shield away: still too much
    expect(canReady(g, 1, GLASS_SWORD)).toBe(false);
    expect(tooHeavy(g, 1, GLASS_SWORD)).toBe(true);
    expect(cardLines(g, 1, GLASS_SWORD).foot).toContain('Too heavy');
    const told: number[] = [];
    expect(await readyFromPack(g, 1, GLASS_SWORD, (at) => told.push(at))).toBe(false);
    expect(told).toEqual([0x9942]); // "Thou art not strong enough!"
    expect(g.s.members[1].equips[3]).toBe(LARGE_SHIELD);
    expect(g.s.equipment[GLASS_SWORD]).toBe(1);
  });

  it('marks on the card what readying it would pack: the shield', () => {
    const { g } = member(11, { 1: RING_MAIL, 3: LARGE_SHIELD });
    expect(cardLines(g, 1, GLASS_SWORD).top.find((l) => l.startsWith('Defence'))).toMatch(/-$/);
  });
});

/** Classic input's Ready list, in the stats window: what is put away goes to the pack, and is listed there still. */
describe("Classic's Ready list", () => {
  it('keeps the only one of an armament when it is put away, to be readied again', async () => {
    const { g, p } = member(20, { 3: LARGE_SHIELD }); // none in the pack
    g.options.input = 'letters';
    const lists: string[][] = [];
    const worn: boolean[] = [];
    const keys = [K.Enter, K.Enter, K.Escape]; // put away, readied again, done
    p.next = () => {
      if (g.menuShown?.title === 'Ready') {
        lists.push([...g.menuShown.labels]);
        worn.push(g.s.members[1].equips.includes(LARGE_SHIELD));
      }
      return keys.shift() ?? K.Escape;
    };
    await pickItem(g, LARGE_SHIELD, 1, 0x52);
    expect(worn).toEqual([true, false, true]);
    expect(lists[0]).toHaveLength(2); // the shield, and the glass sword
    expect(lists[1]).toEqual(lists[0]);
    expect(lists[2]).toEqual(lists[0]);
  });
});
