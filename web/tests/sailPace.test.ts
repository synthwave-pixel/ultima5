import { describe, expect, it } from 'vitest';
import { actor, party } from '../src/game/actors.ts';
import { K } from '../src/game/io.ts';
import { enterWorld, outdoorsLoop } from '../src/game/outdoors.ts';
import { newGame } from './helpers.ts';

/**
 * A frigate under sail (#58): every move waits a moment of real time, whatever the wind. With the wind across the
 * heading the game sailed on without one - tens of moves at once, the ship across the ocean in what looked like one
 * turn, nothing drawn and no key heard (Space, Esc, a new heading) till it struck land.
 */
describe('a frigate under sail', () => {
  for (const heading of [K.Right, K.Up, K.Down, K.Left])
    for (const wind of [1, 2, 3, 4])
      it(`waits between moves, heading ${heading}, wind ${wind}`, async () => {
        const { g, p } = newGame();
        Object.assign(g.s, { mapId: 0, level: 0, x: 20, y: 20, hour: 12, minute: 0 });
        enterWorld(g);
        for (let i = 1; i < 0x20; i++) actor(g, i).tile = 0;
        Object.assign(party(g), { b5: 200, b7: 0 });
        g.s.wind = wind;
        g.s.sailing = heading;
        g.s.partyTile = 0x20 + ({ [K.Up]: 0, [K.Right]: 1, [K.Down]: 2, [K.Left]: 3 } as Record<number, number>)[heading];
        let since = 0;
        let most = 0;
        let moves = 0;
        let [x, y] = [g.s.x, g.s.y];
        p.sleep = async () => {
          since = 0;
        };
        let polls = 0;
        const poll = p.pollKey.bind(p);
        p.pollKey = () => {
          if (g.s.x !== x || g.s.y !== y) {
            [x, y] = [g.s.x, g.s.y];
            moves++;
            most = Math.max(most, ++since);
          }
          if (++polls > 300) throw new Error('enough');
          return poll();
        };
        await outdoorsLoop(g).catch((e: Error) => {
          if (!/enough|ran out/.test(e.message)) throw e;
        });
        expect(moves).toBeGreaterThan(0);
        expect(most).toBeLessThanOrEqual(1); // never two moves without a wait between
      });
});

/**
 * A frigate under sail that strikes land or a creature (#58): the keys pressed or held as it struck are let go, so a
 * press or two more does not sail it on into the next shore - each collision a blow to the hull - before the player
 * sees what happened. As "Blocked!" lets them go on foot.
 */
describe('a frigate under sail striking land', () => {
  it('lets go the keys pressed and held as it struck', async () => {
    const { worldTile } = await import('../src/game/world.ts');
    const { g, p } = newGame();
    Object.assign(g.s, { mapId: 0, level: 0, x: 20, y: 20, hour: 12, minute: 0 });
    enterWorld(g);
    // A square of open water with what a frigate cannot sail on just east of it: shallows, a shore.
    const sea = (t: number): boolean => t === 1 || t === 2;
    let at: [number, number] | null = null;
    for (let y = 10; y < 240 && !at; y++)
      for (let x = 10; x < 240 && !at; x++)
        if (sea(worldTile(g, x, y)) && sea(worldTile(g, x - 1, y)) && !sea(worldTile(g, x + 1, y))) at = [x, y];
    expect(at).not.toBeNull();
    Object.assign(g.s, { x: at![0], y: at![1] });
    enterWorld(g);
    for (let i = 1; i < 0x20; i++) actor(g, i).tile = 0;
    Object.assign(party(g), { b5: 200, b7: 0 });
    Object.assign(g.s, { wind: 4, sailing: K.Right, partyTile: 0x21 }); // the wind behind it, eastward
    let flushed = 0;
    let broken = 0;
    p.flushKeys = () => void flushed++;
    (p as { breakHolds?: () => void }).breakHolds = () => void broken++; // the page's, which the test platform lacks
    let polls = 0;
    const poll = p.pollKey.bind(p);
    p.pollKey = () => {
      if (++polls > 50) throw new Error('enough');
      return poll();
    };
    await outdoorsLoop(g).catch((e: Error) => {
      if (!/enough|ran out/.test(e.message)) throw e;
    });
    expect(p.log).toMatch(/COLLISION|BREAKING UP/); // shallows break a hull, as land does
    expect(flushed).toBeGreaterThan(0);
    expect(broken).toBeGreaterThan(0);
  });
});
