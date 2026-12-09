import { describe, expect, it } from 'vitest';
import { campShortcuts, midnightGateKnown, SPIRITUALITY_REACHED } from '../src/game/campShortcuts.ts';
import type { Game } from '../src/game/game.ts';
import { placeClues } from '../src/game/placeClues.ts';
import { newGame } from './helpers.ts';

/**
 * The camp's shortcuts (docs/superpowers/specs/2026-12-09-u5-timed-camp-design.md): Until Nightfall, Until Midnight and
 * After Midnight, each where it means something - beside a gate site, the midnight ones once the secret is learnt; Until
 * Midnight beside a reagent spot always.
 */
describe('the camp shortcuts', () => {
  const at = (g: Game, x: number, y: number, hour: number, minute = 0, level = 0): void => {
    Object.assign(g.s, { mapId: 0, level, x, y, hour, minute });
  };
  /** A game by moonstone 0's gate site (dx, dy from it), at `hour`:`minute`. */
  const byGate = (hour: number, minute = 0, dx = 0, dy = 0): Game => {
    const { g } = newGame();
    const s = g.s;
    expect(s.moonstoneHeld[0]).toBe(0); // buried in Britannia at the start
    at(g, (s.moonstoneX[0] + dx) & 0xff, (s.moonstoneY[0] + dy) & 0xff, hour, minute, s.moonstoneZ[0]);
    return g;
  };
  const labels = (g: Game): string[] => campShortcuts(g).map((c) => c.label);
  const learnt = (g: Game): Game => {
    g.fog.named.add(SPIRITUALITY_REACHED);
    return g;
  };

  it('offers nothing away from a gate site or a reagent spot', () => {
    expect(labels(byGate(14, 0, 2, 0))).toEqual([]);
    expect(labels(learnt(byGate(14, 0, 0, 2)))).toEqual([]);
  });

  it('offers Until Nightfall on or beside a gate site while the gate is down', () => {
    for (const [dx, dy] of [
      [0, 0],
      [1, 1],
      [-1, 0],
    ])
      expect(labels(byGate(14, 0, dx, dy)), `${dx},${dy}`).toEqual(['Until Nightfall']);
    expect(labels(byGate(5))).toEqual(['Until Nightfall']);
    expect(labels(byGate(19, 55))).toEqual(['Until Nightfall']);
    expect(labels(byGate(20))).toEqual([]);
    expect(labels(byGate(4, 59))).toEqual([]);
  });

  it('keeps the midnight lines at a gate for one who has learnt the secret', () => {
    expect(labels(byGate(14))).toEqual(['Until Nightfall']);
    expect(labels(learnt(byGate(14)))).toEqual(['Until Nightfall', 'Until Midnight', 'After Midnight']);
    expect(labels(learnt(byGate(22)))).toEqual(['Until Midnight', 'After Midnight']);
    expect(labels(learnt(byGate(0, 5)))).toEqual(['After Midnight']); // the shrine's window open now
    expect(labels(learnt(byGate(0, 10)))).toEqual(['Until Midnight']); // Trammel's gate open now
    expect(labels(learnt(byGate(4, 59)))).toEqual(['Until Midnight']);
    expect(labels(learnt(byGate(5)))).toEqual(['Until Nightfall', 'Until Midnight', 'After Midnight']);
  });

  it('counts the time to each target to the minute, and the hours rounded up', () => {
    const lines = campShortcuts(learnt(byGate(13, 37)));
    expect(lines.map((c) => [c.label, c.minutes, c.hours])).toEqual([
      ['Until Nightfall', 6 * 60 + 23, 7],
      ['Until Midnight', 10 * 60 + 23, 11],
      ['After Midnight', 10 * 60 + 33, 11],
    ]);
    expect(campShortcuts(learnt(byGate(0, 3))).map((c) => c.minutes)).toEqual([7]);
  });

  it('learns the midnight secret from Lady Janell, from reaching the shrine, or from an old save with its quest begun', () => {
    const { g } = newGame();
    expect(midnightGateKnown(g)).toBe(false);
    const janell = [...placeClues(g).values()].flat().find((c) => /moongate/i.test(c.text) && /midnight/i.test(c.text));
    expect(janell?.who).toBe('Lady Janell');
    g.fog.named.add(`clue:${janell!.id}`);
    expect(midnightGateKnown(g)).toBe(true);
    const { g: h } = newGame();
    h.fog.named.add(SPIRITUALITY_REACHED);
    expect(midnightGateKnown(h)).toBe(true);
    const { g: old } = newGame();
    old.s.questActive |= 1 << 6;
    expect(midnightGateKnown(old)).toBe(true);
  });

  it('offers Until Midnight on or beside a reagent spot, always, but not in the hour it is found', () => {
    const { g } = newGame();
    const [xs, ys] = [g.data.bytes(0x3e66, 3), g.data.bytes(0x3e6a, 3)];
    for (let i = 0; i < 3; i++) {
      at(g, xs[i], ys[i], 14);
      expect(labels(g), `spot ${i}`).toEqual(['Until Midnight']);
      at(g, xs[i] + 1, ys[i] - 1, 22);
      expect(labels(g), `beside ${i}`).toEqual(['Until Midnight']);
      at(g, xs[i] + 2, ys[i], 22);
      expect(labels(g), `two away ${i}`).toEqual([]);
      at(g, xs[i], ys[i], 0, 30);
      expect(labels(g), `in the hour ${i}`).toEqual([]);
    }
  });

  it('offers nothing in a dungeon or a towne', () => {
    const g = learnt(byGate(14));
    g.s.mapId = 0x21;
    expect(labels(g)).toEqual([]);
    g.s.mapId = 2;
    expect(labels(g)).toEqual([]);
  });
});

describe('the Shrine of Spirituality reached', () => {
  it('is kept when a moongate takes the party there at midnight, and goes with the save', async () => {
    const { moongateTravel } = await import('../src/game/moongate.ts');
    const { setTileAt } = await import('../src/game/world.ts');
    const { T } = await import('../src/game/tiles.ts');
    const { Fog } = await import('../src/game/fog.ts');
    const { g } = newGame();
    const s = g.s;
    Object.assign(s, { mapId: 0, level: s.moonstoneZ[0], x: s.moonstoneX[0], y: s.moonstoneY[0], hour: 0, minute: 5 });
    setTileAt(g, s.x, s.y, T.Moongate);
    expect(await moongateTravel(g)).toBe(true);
    expect(g.fog.named.has(SPIRITUALITY_REACHED)).toBe(true);
    expect(Fog.decode(JSON.parse(JSON.stringify(g.fog.encode())) as ReturnType<typeof g.fog.encode>).named.has(SPIRITUALITY_REACHED)).toBe(
      true,
    );
  });

  it('is not kept by a gate ridden at any other hour', async () => {
    const { moongateTravel } = await import('../src/game/moongate.ts');
    const { setTileAt } = await import('../src/game/world.ts');
    const { T } = await import('../src/game/tiles.ts');
    const { g } = newGame();
    const s = g.s;
    Object.assign(s, { mapId: 0, level: s.moonstoneZ[0], x: s.moonstoneX[0], y: s.moonstoneY[0], hour: 22, minute: 0 });
    setTileAt(g, s.x, s.y, T.Moongate);
    expect(await moongateTravel(g)).toBe(false);
    expect(g.fog.named.has(SPIRITUALITY_REACHED)).toBe(false);
  });
});
