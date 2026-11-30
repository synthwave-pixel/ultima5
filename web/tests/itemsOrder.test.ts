import { describe, expect, it } from 'vitest';
import { K, Pad } from '../src/game/io.ts';
import { useCommand } from '../src/game/magic.ts';
import type { Rules } from '../src/game/settings.ts';
import { itemOrder, ztatsCommand } from '../src/game/zstats.ts';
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
  s.sextants = 1;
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

const kinds = (labels: string[]): string[] =>
  labels.map((l) =>
    /scroll|light/i.test(l)
      ? 'scroll'
      : /potion|heal/i.test(l)
        ? 'potion'
        : /carpet|crpt/i.test(l)
          ? 'carpet'
          : /sextant/i.test(l)
            ? 'sextant'
            : /watch/i.test(l)
              ? 'watch'
              : /crown/i.test(l)
                ? 'crown'
                : l,
  );

describe('the Items list order (discussion #91)', () => {
  for (const input of ['controller', 'letters'] as const) {
    for (const rules of ['modern', 'story'] as const) {
      it(`puts the tools first, then the quest items, potions and scrolls, under ${rules} (${input})`, async () => {
        expect(kinds(await useList(rules, input))).toEqual(['carpet', 'sextant', 'watch', 'crown', 'potion', 'scroll']);
      });
    }
    it(`keeps 1988's order under the Classic rules (${input})`, async () => {
      expect(kinds(await useList('classic', input))).toEqual(['scroll', 'potion', 'carpet', 'crown', 'sextant', 'watch']);
    });
  }

  it('lists every item once, in the Story and Modern order', () => {
    const { g } = newGame();
    g.options.rules = 'modern';
    expect([...(itemOrder(g) ?? [])].sort((a, b) => a - b)).toEqual(Array.from({ length: 0x26 }, (_, i) => i));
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
});
