import { describe, expect, it } from 'vitest';
import { journalTop } from '../src/game/journal.ts';
import { knowsPlace } from '../src/game/placeNames.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * A dungeon named on the map as soon as the journal names it (#59): its sealed mouth seen - which the party cannot
 * enter till its Word opens it - or it unsealed, as well as its name or its Word heard or the party been in.
 */
describe("a dungeon's name on the map", () => {
  it('is known once its sealed entrance is seen, as the journal has it', () => {
    const { g } = newGame();
    journeyOnward(g);
    const deceit = g.data.locations[0x20];
    expect(knowsPlace(g, 'place:33')).toBe(false);
    g.fog.mark(false, deceit.x, deceit.y);
    expect(knowsPlace(g, 'place:33')).toBe(true);
    expect(
      journalTop(g)
        .find((l) => l.label.startsWith('Dungeons'))!
        .open!.lines[0].label.trim(),
    ).toBe('Deceit');
  });

  it("Doom's, once its door in the Underworld is seen - not Britannia's square above it", () => {
    const { g } = newGame();
    journeyOnward(g);
    const doom = g.data.locations[0x27];
    g.fog.mark(false, doom.x, doom.y);
    expect(knowsPlace(g, 'place:40')).toBe(false);
    g.fog.mark(true, doom.x, doom.y);
    expect(knowsPlace(g, 'place:40')).toBe(true);
  });

  it('is known once unsealed', () => {
    const { g } = newGame();
    journeyOnward(g);
    g.s.d58d0[3] = 1; // Wrong
    expect(knowsPlace(g, 'place:36')).toBe(true);
  });

  it('is named by Look at its collapsed entrance', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    const { K } = await import('../src/game/io.ts');
    const { lookCommand } = await import('../src/game/look.ts');
    const deceit = g.data.locations[0x20];
    Object.assign(g.s, { mapId: 0, level: 0, x: deceit.x, y: deceit.y + 1, partyTile: 0x1c });
    const { enterWorld } = await import('../src/game/outdoors.ts');
    enterWorld(g);
    p.keys.push(K.Up);
    await lookCommand(g);
    expect(p.log).toMatch(/Deceit/);
    expect(g.fog.named.has('place:33')).toBe(true);
  });
});
