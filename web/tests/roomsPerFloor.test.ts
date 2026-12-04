import { describe, expect, it } from 'vitest';
import { clearedRooms, markCleared } from '../src/game/dungeon.ts';
import type { Game } from '../src/game/game.ts';
import { journeyOnward } from '../src/game/run.ts';
import { parseSave, restore, serialize } from '../src/game/ultima5Saves.ts';
import { newGame } from './helpers.ts';

/** A dungeon with the same room (room 1) behind a door on its first and third floors (#89). */
function twoCopies(g: Game, mapId = 0x23): void {
  journeyOnward(g);
  const s = g.s;
  s.mapId = mapId;
  s.dungeon.fill(0);
  s.dungeon[5] = 0xf1; // floor 1
  s.dungeon[2 * 64 + 5] = 0xf1; // floor 3
}

describe('dungeon rooms cleared (#89)', () => {
  it("keeps each floor's copy of a room apart under the Modern rules", () => {
    const { g } = newGame();
    g.options.rules = 'modern';
    twoCopies(g);
    g.s.level = 0;
    markCleared(g, 1);
    clearedRooms(g);
    expect(g.s.dungeon[5]).toBe(0xa1);
    expect(g.s.dungeon[2 * 64 + 5]).toBe(0xf1);
  });

  it('keeps them apart under the Story rules', () => {
    const { g } = newGame();
    g.options.rules = 'story';
    twoCopies(g);
    g.s.level = 2;
    markCleared(g, 1);
    clearedRooms(g);
    expect(g.s.dungeon[5]).toBe(0xf1);
    expect(g.s.dungeon[2 * 64 + 5]).toBe(0xa1);
  });

  it('clears every copy at once under the Classic rules, as 1988 did', () => {
    const { g } = newGame();
    g.options.rules = 'classic';
    twoCopies(g);
    g.s.level = 0;
    markCleared(g, 1);
    clearedRooms(g);
    expect(g.s.dungeon[5]).toBe(0xa1);
    expect(g.s.dungeon[2 * 64 + 5]).toBe(0xa1);
  });

  it("keeps one dungeon's rooms from another's", () => {
    const { g } = newGame();
    g.options.rules = 'modern';
    twoCopies(g, 0x23);
    g.s.level = 0;
    markCleared(g, 1);
    twoCopies(g, 0x24);
    clearedRooms(g);
    expect(g.s.dungeon[5]).toBe(0xf1);
  });

  it('keeps the floors cleared through a save', () => {
    const { g } = newGame();
    g.options.rules = 'modern';
    twoCopies(g);
    g.s.level = 2;
    markCleared(g, 1);
    const saved = JSON.stringify(serialize(g));
    const { g: h } = newGame();
    h.options.rules = 'modern';
    restore(h, parseSave(saved));
    twoCopies(h);
    clearedRooms(h);
    expect(h.s.dungeon[5]).toBe(0xf1);
    expect(h.s.dungeon[2 * 64 + 5]).toBe(0xa1);
  });

  it("keeps 1988's flag through a save under the Classic rules: every copy still cleared", () => {
    const { g } = newGame();
    g.options.rules = 'classic';
    twoCopies(g);
    g.s.level = 0;
    markCleared(g, 1);
    const saved = JSON.stringify(serialize(g));
    const { g: h } = newGame();
    h.options.rules = 'classic';
    restore(h, parseSave(saved));
    twoCopies(h);
    clearedRooms(h);
    expect(h.s.dungeon[5]).toBe(0xa1);
    expect(h.s.dungeon[2 * 64 + 5]).toBe(0xa1);
  });

  it('keeps a room won in the dungeon as saved from within it: its door a plain one on reload', () => {
    const { g } = newGame();
    g.options.rules = 'modern';
    twoCopies(g);
    g.s.level = 0;
    markCleared(g, 1);
    g.s.dungeon[5] &= 0xaf; // as enterRoom leaves the door behind it
    const saved = JSON.stringify(serialize(g));
    const { g: h } = newGame();
    h.options.rules = 'modern';
    restore(h, parseSave(saved));
    clearedRooms(h); // the dungeon taken up again as saved (dungeonLoop)
    expect(h.s.mapId).toBe(0x23);
    expect(h.s.dungeon[5]).toBe(0xa1);
    expect(h.s.dungeon[2 * 64 + 5]).toBe(0xf1);
  });
});
