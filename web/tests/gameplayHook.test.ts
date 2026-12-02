import { describe, expect, it } from 'vitest';
import { gameplayLines } from '../src/game/menu.ts';
import { newGame } from './helpers.ts';

/**
 * A game's own Gameplay lines (GameHooks.gameplayLines): Ultima IV's port sets one (its Ranged choice); Ultima V sets
 * none, and its page is as it was.
 */
describe("a game's own Gameplay lines", () => {
  it('come after Snap targets, each acting as it is chosen; none where the game gives none', async () => {
    const { g } = newGame(1);
    const plain = gameplayLines(g).map((l) => l.label);
    let on = false;
    g.hooks.gameplayLines = () => [{ label: `Extra: ${on ? 'On' : 'Off'}`, note: 'A line of the game’s own.', act: () => void (on = !on) }];
    const lines = gameplayLines(g);
    const labels = lines.map((l) => l.label);
    const at = labels.findIndex((l) => l.startsWith('Snap targets'));
    expect(labels[at + 1]).toBe('Extra: Off');
    expect(labels.filter((l) => !l.startsWith('Extra'))).toEqual(plain);
    await lines[at + 1].act!();
    expect(gameplayLines(g)[at + 1].label).toBe('Extra: On');
    g.hooks.gameplayLines = undefined;
    expect(gameplayLines(g).map((l) => l.label)).toEqual(plain);
  });
});
