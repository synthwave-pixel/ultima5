import { describe, expect, it } from 'vitest';
import { K, Pad } from '../src/game/io.ts';
import { useCommand } from '../src/game/magic.ts';
import type { Rules } from '../src/game/settings.ts';
import { itemOrder, useCounts, USE_ITEMS, ztatsCommand } from '../src/game/zstats.ts';
import { newGame } from './helpers.ts';

/** What Use's Items list offers, in order, for a party with a scroll, a potion and some tools (discussion #91). */
async function useList(rules: Rules, input: 'controller' | 'letters'): Promise<string[]> {
  const { g, p } = newGame();
  g.options.rules = rules;
  g.options.input = input;
  const s = g.s;
  s.mapId = 0; // Britannia
  s.scrolls.fill(0);
  s.potions.fill(0);
  s.scrolls[0] = 1; // Great light
  s.potions[1] = 1; // Heal
  s.carpets = 1;
  s.blackBadge = 1; // (not the sextant: greyed by day, it would go below)
  s.members[1].hp = 1; // the Heal potion usable
  s.pocketWatch = 1;
  s.crown = 1;
  let labels: string[] = [];
  let calls = 0;
  p.next = () => {
    if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
    const m = g.menuShown;
    if (m?.title === 'Items' && labels.length === 0) labels = [...m.labels];
    return input === 'controller' ? Pad.B : 0x1b;
  };
  await useCommand(g);
  return labels;
}

const KINDS: [RegExp, string][] = [
  [/scroll|light/i, 'scroll'],
  [/potion|heal/i, 'potion'],
  [/carpet|crpt/i, 'carpet'],
  [/watch/i, 'watch'],
  [/torch/i, 'torches'],
  [/crown/i, 'crown'],
  [/badge/i, 'badge'],
  [/box/i, 'box'],
];
/** Each label as the kind of thing it is. */
const kinds = (labels: string[]): string[] => labels.map((l) => KINDS.find(([re]) => re.test(l))?.[1] ?? l);

describe('the Items list order (discussion #91)', () => {
  for (const input of ['controller', 'letters'] as const) {
    for (const rules of ['modern', 'story'] as const) {
      it(`puts the tools first, then the quest items, potions and scrolls, under ${rules} (${input})`, async () => {
        expect(kinds(await useList(rules, input))).toEqual(['carpet', 'watch', 'torches', 'crown', 'badge', 'potion', 'scroll']);
      });
    }
    it(`keeps 1988's order under the Classic rules (${input})`, async () => {
      expect(kinds(await useList('classic', input))).toEqual(['scroll', 'potion', 'carpet', 'crown', 'watch', 'badge', 'torches']);
    });
  }

  /** Use on a controller, out of doors with Shamino hurt: a Summon daemon scroll (only in a fight), a Heal potion, the box. */
  async function greyed(rules: Rules): Promise<{ labels: string[]; enabled: boolean[] }> {
    const { g, p } = newGame();
    g.options.rules = rules;
    g.options.input = 'controller';
    const s = g.s;
    s.mapId = 0;
    s.scrolls.fill(0);
    s.potions.fill(0);
    s.torches = 0;
    s.scrolls[5] = 1; // Summon daemon: greyed out of a fight
    s.potions[1] = 1; // Heal
    s.sandalwoodBox = 1; // greyed everywhere
    s.pocketWatch = 0;
    s.members[1].hp = 1;
    let shown: { labels: string[]; enabled: boolean[] } | null = null;
    let calls = 0;
    p.next = () => {
      if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
      const m = g.menuShown;
      if (m?.title === 'Items' && !shown) shown = { labels: [...m.labels], enabled: [...m.enabled] };
      return Pad.B;
    };
    await useCommand(g);
    if (!shown) throw new Error('no Items menu');
    return shown;
  }

  it('puts what cannot be used here below the rest, each part in its order, under Modern', async () => {
    const { labels, enabled } = await greyed('modern');
    expect(kinds(labels)).toEqual(['potion', 'box', 'scroll']);
    expect(enabled).toEqual([true, false, false]);
  });

  it("leaves 1988's order with the greyed where they fall under Classic", async () => {
    const { labels, enabled } = await greyed('classic');
    expect(kinds(labels)).toEqual(['scroll', 'potion', 'box']);
    expect(enabled).toEqual([false, true, false]);
  });

  /** What Use lists in a fight for a party with the Amulet, the Crown, the Black Badge and a Heal potion. */
  async function inAFight(rules: Rules, input: 'controller' | 'letters'): Promise<string[]> {
    const { g, p } = newGame();
    g.options.rules = rules;
    g.options.input = input;
    const s = g.s;
    s.mapId = 0x80; // a fight
    s.scrolls.fill(0);
    s.potions.fill(0);
    s.torches = 0;
    s.potions[1] = 1;
    s.pocketWatch = 0;
    s.amulet = 1;
    s.crown = 1;
    s.blackBadge = 1;
    let labels: string[] | null = null;
    let calls = 0;
    p.next = () => {
      if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
      const m = g.menuShown;
      if (m?.title === 'Items' && !labels) labels = [...m.labels];
      return input === 'controller' ? Pad.B : 0x1b;
    };
    await useCommand(g);
    return labels ?? [];
  }

  for (const input of ['controller', 'letters'] as const) {
    it(`leaves the Amulet and the Black Badge out of a fight's list, keeping the Crown (${input})`, async () => {
      const labels = await inAFight('modern', input);
      expect(labels.some((l) => /crown/i.test(l))).toBe(true);
      expect(labels.some((l) => /amulet|badge/i.test(l))).toBe(false);
    });
    it(`lists them in a fight under Classic (${input})`, async () => {
      const labels = await inAFight('classic', input);
      expect(labels.filter((l) => /amulet|crown|badge/i.test(l))).toHaveLength(3);
    });
  }

  /** Every item held, in a fight: what Use would list, by index. */
  function heldInAFight(rules: Rules): number[] {
    const { g } = newGame();
    g.options.rules = rules;
    const s = g.s;
    s.mapId = 0x80;
    s.scrolls.fill(1);
    s.potions.fill(1);
    s.moonstoneHeld.fill(0xff);
    s.shards.fill(1);
    Object.assign(s, { carpets: 1, skullKeys: 1, amulet: 1, crown: 1, sceptre: 1, spyglasses: 1, hmsCapePlans: 1 });
    Object.assign(s, { sextants: 1, pocketWatch: 1, blackBadge: 1, sandalwoodBox: 1 });
    const c = useCounts(g);
    return Array.from({ length: 0x26 }, (_, i) => i).filter((i) => c[i] !== 0);
  }

  it('leaves out of a fight what can never work there or only tells the time, keeping what might', () => {
    expect(heldInAFight('modern')).toEqual([
      0,
      2,
      3,
      5,
      7, // scrolls: Great light, Protection, Negate magic, Summon daemon, Time stop
      9,
      10,
      11,
      12,
      13,
      14, // potions: Heal, Cure, Poison, Sleep, Rat, Invisibility
      0x11,
      0x13,
      0x14,
      0x21, // Skull Keys, Crown, Sceptre, HMS Cape plans
    ]);
  });

  it('lists everything in a fight under Classic', () => {
    expect(heldInAFight('classic')).toHaveLength(0x26);
  });

  /** Use in a fight: the Crown, a Heal potion with no one hurt, the pocket watch. */
  async function watchInAFight(input: 'controller' | 'letters'): Promise<{ labels: string[]; enabled: boolean[] }> {
    const { g, p } = newGame();
    g.options.rules = 'modern';
    g.options.input = input;
    const s = g.s;
    s.mapId = 0x80;
    s.scrolls.fill(0);
    s.potions.fill(0);
    s.torches = 0;
    s.potions[1] = 1;
    s.crown = 1;
    s.pocketWatch = 1;
    let shown: { labels: string[]; enabled: boolean[] } | null = null;
    let calls = 0;
    p.next = () => {
      if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
      const m = g.menuShown;
      if (m?.title === 'Items' && !shown) shown = { labels: [...m.labels], enabled: [...m.enabled] };
      return input === 'controller' ? Pad.B : 0x1b;
    };
    await useCommand(g);
    if (!shown) throw new Error('no Items menu');
    return shown;
  }

  for (const input of ['controller', 'letters'] as const) {
    it(`leaves the pocket watch out of a fight (${input})`, async () => {
      const { labels, enabled } = await watchInAFight(input);
      expect(kinds(labels)).toEqual(['crown', 'potion']);
      if (input === 'controller') expect(enabled).toEqual([true, false]);
    });
  }

  it('lists every item once, in the Story and Modern order', () => {
    const { g } = newGame();
    g.options.rules = 'modern';
    expect([...(itemOrder(g) ?? [])].sort((a, b) => a - b)).toEqual(Array.from({ length: USE_ITEMS }, (_, i) => i));
  });

  for (const [rules, want] of [
    ['modern', ['Magic Crpt', 'Pocket Watch', 'Crown']],
    ['classic', ['Magic Crpt', 'Crown', 'Pocket Watch']],
  ] as const) {
    it(`orders the Z-stats Items page the same way under ${rules}`, async () => {
      const { g, p } = newGame();
      g.options.rules = rules;
      g.options.input = 'letters';
      g.s.carpets = 1;
      g.s.crown = 1;
      g.s.pocketWatch = 1;
      p.keys.push(K.Enter, K.Left, K.Left, K.Escape); // the first member's page, back past the armaments to the items
      await ztatsCommand(g);
      const at = want.map((name) => p.log.lastIndexOf(name));
      expect(
        at.every((i) => i >= 0),
        p.log.slice(-300),
      ).toBe(true);
      expect([...at].sort((a, b) => a - b)).toEqual(at);
    });
  }

  for (const input of ['letters', 'controller'] as const) {
    it(`leaves Use's torches out of the Z-stats Items page (no "NaN" line), Input at ${input}`, async () => {
      const { g, p } = newGame();
      g.options.rules = 'modern';
      g.options.input = input;
      g.s.pocketWatch = 1;
      g.s.torches = 5;
      p.keys.push(K.Enter, K.Left, K.Left, K.Escape);
      await ztatsCommand(g);
      expect(p.log).toContain('Pocket Watch');
      expect(p.log).not.toContain('NaN');
    });
  }
});
