import { describe, expect, it } from 'vitest';
import { readLocations } from '../src/data/maps.ts';
import { choosePhase, gateLines } from '../src/game/gatePhases.ts';
import { getDigit } from '../src/game/input.ts';
import { K, Pad } from '../src/game/io.ts';
import { newGame } from './helpers.ts';

/** Issue 106: Gate Travel's dial asked "How many?"; the controller now picks a phase from a list of where each goes. */
describe('Gate Travel: where each phase goes', () => {
  it('lists the eight phases, a stone outdoors unseen as ?', () => {
    const { g } = newGame();
    const lines = gateLines(g);
    expect(lines).toHaveLength(8);
    lines.forEach((l, i) => {
      expect(l.glyph).toBe(0x30 + i);
      expect(l.label).toMatch(/^. - /);
    });
    // A new game has seen none of the gates' squares.
    expect(lines.every((l) => l.label.endsWith('- ?'))).toBe(true);
  });

  it('names a stone outdoors by the nearest place on the map, once its square is seen', () => {
    const { g } = newGame();
    const s = g.s;
    for (let i = 0; i < 8; i++) g.fog.mark(s.moonstoneZ[i] !== 0, s.moonstoneX[i], s.moonstoneY[i]);
    const lines = gateLines(g);
    expect(lines.some((l) => l.label.endsWith('- ?'))).toBe(false);
    // Each named by a place, or what the place looks like till its name is learnt ("Towne?").
    for (const l of lines) expect(l.label.length).toBeGreaterThan(4);
  });

  it('names a stone in a town or dungeon by the place, and its level', () => {
    const { g } = newGame();
    const locs = readLocations(g.data.ovl);
    const shame = locs.find((l) => l.name.toUpperCase() === 'SHAME')!;
    g.s.moonstoneHeld[2] = shame.id;
    g.s.moonstoneZ[2] = 2;
    expect(gateLines(g)[2].label).toBe('3 - Shame, level 3');
    const yew = locs.find((l) => l.name.toUpperCase() === 'YEW')!;
    g.s.moonstoneHeld[4] = yew.id;
    g.s.moonstoneZ[4] = 0;
    expect(gateLines(g)[4].label).toMatch(/^5 - Yew/);
  });

  it('shows a stone the party carries, and will not take it', () => {
    const { g } = newGame();
    g.s.moonstoneHeld[0] = 0xff;
    const line = gateLines(g)[0];
    expect(line.label).toBe('1 - carried');
    expect(line.enabled).toBe(false);
  });

  it('answers the phase chosen as its digit, and none on B', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    p.keys.push(K.Down, K.Down, Pad.A);
    expect(await choosePhase(g)).toBe(0x33);
    expect(g.menuShown).toBeNull();
    p.keys.push(Pad.B);
    expect(await choosePhase(g)).toBe(K.Space);
  });

  it('steps over a carried stone', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    g.s.moonstoneHeld[1] = 0xff;
    p.keys.push(K.Down, Pad.A);
    expect(await choosePhase(g)).toBe(0x33);
  });
});

describe('the shrine offering, dialled in gold', () => {
  it('shows each hundred as gold, no more than the party has', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    g.s.gold = 250;
    p.keys.push(K.Up, K.Up, K.Up, Pad.A);
    const k = await getDigit(g, true, Math.floor(g.s.gold / 100), {
      title: 'Offering',
      shown: (n) => `${n * 100} G`,
      caption: () => `You have ${g.s.gold} G`,
    });
    expect(k).toBe(0x32);
    expect(p.log).toContain('200 G');
    expect(p.log).not.toContain('300 G');
    expect(p.log).toContain('You have 250 G');
    expect(p.log).not.toContain('How many?');
  });
});
