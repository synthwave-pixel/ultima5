import { describe, expect, it } from 'vitest';
import { K, Pad } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { merchant } from '../src/game/shops.ts';
import { newGame } from './helpers.ts';

/**
 * A shop by controller with the Dialog setting at Log (merchantSpeech.ts does the same for Play): the shopkeeper's
 * lettered lists ("a...Keys") are the menu's, not printed in the log as well - letters a controller player cannot
 * type - and a choice is echoed by its word ("Keys"), not its letter. By keyboard, 1988's lists and letters stay.
 */
type Input = 'controller' | 'letters';

interface Visited {
  log: string;
  menus: string[][];
}

/** At the first shop of `kind` (0x81 on), answering each menu by `pick` (a label's index, or B for none). */
async function visit(kind: number, input: Input, pick: (labels: string[], seen: number) => number, keys: number[] = []): Promise<Visited> {
  const { g, p } = newGame();
  journeyOnward(g);
  g.options.dialog = 'log';
  g.options.input = input;
  g.s.mapId = g.data.bytes(0x23ca + (kind - 0x81) * 16, 16)[0];
  g.s.townAir = 0xff;
  g.s.gold = 500;
  const menus: string[][] = [];
  const typed = [...keys];
  let budget = 60;
  p.next = () => {
    if (--budget < 0) return Pad.B;
    const m = g.menuShown;
    if (!m) return typed.shift() ?? Pad.B;
    menus.push([...m.labels]);
    const i = pick(m.labels, menus.length);
    if (i < 0) return Pad.B;
    return m.at === i ? Pad.A : m.at < i ? K.Down : K.Up;
  };
  await merchant(g, kind);
  return { log: p.log, menus };
}

/** The first answer whose label is `want`, else the first; B after `upTo` menus. */
const choose =
  (want: string[], upTo = 6) =>
  (labels: string[], seen: number): number => {
    if (seen > upTo) return -1;
    const i = labels.findIndex((l) => want.includes(l));
    return i >= 0 ? i : 0;
  };

const GUILD = 0x86;
const SHIPWRIGHT = 0x84;
const HERBALIST = 0x85;

describe('a shop by controller, the Dialog setting at Log', () => {
  it("leaves the guild's lettered list out of the log, offering it as a menu, and echoes Keys for a", async () => {
    const { log, menus } = await visit(GUILD, 'controller', choose(['Yes', 'Keys'], 3));
    expect(menus).toContainEqual(['Keys', 'Gems', 'Torches']);
    expect(log).not.toMatch(/a\.{3,}Keys/);
    expect(log).not.toMatch(/c\.{3,}Torches/);
    expect(log).toMatch(/\nKeys\n\n"These keys/);
    expect(log).not.toMatch(/\na\n\n"These keys/);
  });

  it("leaves the herbalist's lettered reagents out of the log", async () => {
    const { log, menus } = await visit(HERBALIST, 'controller', choose(['Yes'], 2));
    expect(menus.some((m) => m.includes('Ginseng') && m.includes('Mandrake'))).toBe(true);
    expect(log).not.toMatch(/A\.{3,}Ginseng/);
  });

  it("echoes the shipwright's Frigate by its word, not F", async () => {
    const { log } = await visit(SHIPWRIGHT, 'controller', choose(['Yes', 'Frigate'], 2));
    expect(log).toMatch(/\nFrigate\n\nThese stout/);
    expect(log).not.toMatch(/\nF\n\nThese stout/);
  });
});

describe('the pub by controller, the Dialog setting at Log', () => {
  it('echoes Mutton by its word, not M', async () => {
    const { log } = await visit(0x82, 'controller', choose(['Yes', 'Mutton'], 2));
    expect(log).toMatch(/\nMutton\n\n"That will be/);
    expect(log).not.toMatch(/\nM\n\n"That will be/);
  });
});

describe('a shop by keyboard keeps 1988', () => {
  it("prints the guild's lettered list and echoes the letter typed", async () => {
    const { log } = await visit(GUILD, 'letters', () => -1, [0x59, 0x41, 0x4e, 0x20, 0x20, 0x4e]);
    expect(log).toMatch(/a\.{3,}Keys/);
    expect(log).toMatch(/Thy concern\?" *a\n/);
  });
});
