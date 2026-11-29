import { describe, expect, it } from 'vitest';
import type { Game } from '../src/game/game.ts';
import { Win } from '../src/game/frame.ts';
import { startArena } from '../src/game/devStarts.ts';
import { journeyOnward } from '../src/game/run.ts';
import { fighter, newGame } from './helpers.ts';

/** The lines printed in the message log as `run` goes, each as it ends. */
async function logged(g: Game, run: () => Promise<unknown>): Promise<string[]> {
  const lines: string[] = [];
  let line = '';
  const t = g.text as unknown as { printChar: (c: number) => void };
  const was = t.printChar.bind(g.text);
  t.printChar = (c: number) => {
    if (g.text.current === Win.messages) {
      if (c === 13 || c === 10) {
        lines.push(line.trim());
        line = '';
      } else line += String.fromCharCode(c & 0x7f);
    }
    was(c);
  };
  await run().catch(() => {});
  return lines;
}

const fight = async (auto: boolean): Promise<string[]> => {
  const { g, p } = newGame(7);
  journeyOnward(g);
  g.options.autoCombat = auto ? 'all' : 'off';
  let budget = 3000;
  const play = fighter(g);
  p.next = () => {
    if (--budget === 0) throw new Error('long');
    return auto ? 0 : play();
  };
  return logged(g, () => startArena(g, 2)); // grass: orcs
};

/**
 * Auto combat's turns in the log (discussion #79): with a party and many foes the log ran by too fast to follow -
 * each turn led by its member's arms ("Iolo, armed with Main Gauche, Short Sword:"), each step a line of its own. A
 * turn auto combat plays now says nothing for a step or a Pass, and for anything else only whose turn it is
 * ("Iolo:") before what is done; a turn the player plays is as ever.
 */
describe('the log of a fight', () => {
  it('played by auto combat: no arms, no steps or Passes, only who acts before what they do', async () => {
    const lines = await fight(true);
    const names = ['Tester', 'Shamino', 'Iolo'];
    expect(lines.some((l) => /armed with/.test(l))).toBe(false);
    expect(lines.filter((l) => /^(North|South|East|West|Pass)( \(x\d+\))?$/.test(l))).toEqual([]);
    expect(lines.some((l) => names.some((n) => l === `${n}:`))).toBe(true);
    expect(lines.some((l) => /killed!|missed!|grazed!|hit!/.test(l))).toBe(true);
  });

  it('played by the player: each turn led by its member and their arms, as ever', async () => {
    const lines = await fight(false);
    expect(lines.some((l) => /armed with/.test(l))).toBe(true);
  });
});
