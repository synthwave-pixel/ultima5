import { describe, expect, it } from 'vitest';
import { party } from '../src/game/actors.ts';
import { SPIRITUALITY_REACHED } from '../src/game/campShortcuts.ts';
import { holeUpCommand } from '../src/game/combat.ts';
import type { Game } from '../src/game/game.ts';
import { K } from '../src/game/io.ts';
import { enterWorld } from '../src/game/outdoors.ts';
import { journeyOnward } from '../src/game/run.ts';
import { A } from '../src/game/tiles.ts';
import { keys, newGame } from './helpers.ts';

/**
 * Hole up & camp with the shortcuts (campShortcuts.ts): a list, "Camp", where any applies - the shortcuts, then Hours...
 * - and today's hours question straight away where none does, and always with the Classic rules.
 */
describe('the camp list', () => {
  const atGate = (hour: number, rules: Game['options']['rules'] = 'modern'): { g: Game; p: ReturnType<typeof newGame>['p'] } => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.rules = rules;
    const s = g.s;
    // On foot in Britannia, a step north of moonstone 0's gate site.
    Object.assign(s, {
      mapId: 0,
      level: s.moonstoneZ[0],
      x: s.moonstoneX[0],
      y: s.moonstoneY[0] - 1,
      hour,
      minute: 37,
      partyTile: A.Avatar,
    });
    enterWorld(g);
    party(g).tile = party(g).anim = A.Avatar; // as the view's drawing sets it (world.ts overlayActors)
    g.fog.named.add(SPIRITUALITY_REACHED);
    const dice = g.random.bind(g);
    g.random = (lo: number, hi: number): number => (lo === 0 && hi === 0x3f ? 1 : dice(lo, hi)); // no ambush
    p.next = () => K.Space;
    return { g, p };
  };

  it('camps to the shortcut chosen: the second line, Until Midnight, then no watch', async () => {
    const { g, p } = atGate(13);
    p.keys.push(K.Down, K.Enter, ...keys('N'));
    await holeUpCommand(g);
    expect([g.s.hour, g.s.minute]).toEqual([0, 0]);
    expect(p.log).toContain('Until Midnight');
    expect(p.log).not.toMatch(/For how many\s+hours/);
  });

  it('asks the hours as today from its last line, Hours...', async () => {
    const { g, p } = atGate(13);
    p.keys.push(K.Up, K.Enter, ...keys('3', 'N'));
    await holeUpCommand(g);
    expect(p.log).toMatch(/For how many\s+hours/);
    expect([g.s.hour, g.s.minute]).toEqual([16, 2]);
  });

  it('makes no camp and spends no turn when the list is backed out of', async () => {
    const { g, p } = atGate(13);
    p.keys.push(K.Escape);
    await holeUpCommand(g);
    expect(g.cancelled).toBe(true);
    expect([g.s.hour, g.s.minute]).toEqual([13, 37]);
  });

  it('asks the hours straight away where no shortcut applies, and always with the Classic rules', async () => {
    for (const [dx, rules] of [
      [2, 'modern'],
      [0, 'classic'],
    ] as const) {
      const { g, p } = atGate(13, rules);
      g.s.x += dx; // two away from the gate site: on land still
      p.keys.push(...keys('3', 'N'));
      await holeUpCommand(g);
      expect(p.log, rules).toMatch(/For how many\s+hours/);
      expect(p.log, rules).not.toContain('Until Midnight');
    }
  });
});

describe('a camp on a gate site, to midnight', () => {
  it('wakes on the risen gate, which takes the party to the Shrine of Spirituality', async () => {
    const { moongateTravel } = await import('../src/game/moongate.ts');
    const { tileAt } = await import('../src/game/world.ts');
    const { T } = await import('../src/game/tiles.ts');
    const { g, p } = newGame();
    journeyOnward(g);
    const s = g.s;
    Object.assign(s, {
      mapId: 0,
      level: s.moonstoneZ[0],
      x: s.moonstoneX[0],
      y: s.moonstoneY[0],
      hour: 15,
      minute: 12,
      partyTile: A.Avatar,
    });
    enterWorld(g);
    party(g).tile = party(g).anim = A.Avatar;
    g.fog.named.add(SPIRITUALITY_REACHED);
    const dice = g.random.bind(g);
    g.random = (lo: number, hi: number): number => (lo === 0 && hi === 0x3f ? 1 : dice(lo, hi));
    p.next = () => K.Space;
    p.keys.push(K.Down, K.Enter, ...keys('N')); // Until Midnight, no watch
    await holeUpCommand(g);
    expect([s.hour, s.minute, s.x, s.y]).toEqual([0, 0, s.moonstoneX[0], s.moonstoneY[0]]);
    // Risen as the camp ends, not at the next frame: the turn's check (outdoors.ts) comes before any, and the party's
    // next command could spend the shrine's ten minutes.
    expect(tileAt(g, s.x, s.y)).toBe(T.Moongate);
    expect(await moongateTravel(g)).toBe(true);
  });
});
