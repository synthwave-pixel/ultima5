import { describe, expect, it } from 'vitest';
import { campOutdoors } from '../src/game/combat.ts';
import { K } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * A shortcut's camp (campShortcuts.ts) wakes at its minute, not merely in its hour: 1988's camp stopped once the hour
 * came round, in five-minute steps, so as much as four minutes after it - and After Midnight's 00:10 is no hour at all.
 */
describe('a camp to the minute', () => {
  const camped = async (hour: number, minute: number, hours: number, minutes?: number) => {
    const { g, p } = newGame();
    journeyOnward(g);
    Object.assign(g.s, { hour, minute });
    const dice = g.random.bind(g);
    g.random = (lo: number, hi: number): number => (lo === 0 && hi === 0x3f ? 1 : dice(lo, hi)); // no ambush
    p.next = () => K.Space;
    await campOutdoors(g, -1, hours, minutes);
    return g.s;
  };

  it('wakes at the minute asked, across midnight', async () => {
    for (const [h, m, minutes, end] of [
      [13, 37, 6 * 60 + 23, [20, 0]],
      [22, 41, 60 + 19, [0, 0]],
      [22, 41, 60 + 29, [0, 10]],
      [0, 3, 7, [0, 10]],
    ] as const) {
      const s = await camped(h, m, Math.ceil(minutes / 60), minutes);
      expect([s.hour, s.minute], `${h}:${m} + ${minutes}`).toEqual(end);
    }
  });

  it('keeps the hours’ own ending where no minutes are asked: the hour come round', async () => {
    const s = await camped(13, 37, 3);
    expect([s.hour, s.minute]).toEqual([16, 2]);
  });
});
