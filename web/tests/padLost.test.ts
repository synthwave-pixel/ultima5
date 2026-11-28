import { afterEach, describe, expect, it, vi } from 'vitest';
import { K, Pad } from '../src/game/io.ts';
import { GamepadInput } from '../src/ui/gamepad.ts';

/** A pad as the Gamepad API reports it, with the standard buttons `down` pressed. */
const padOf = (down: number[] = [], index = 0) => ({
  connected: true,
  index,
  id: 'pad',
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
});

afterEach(() => vi.unstubAllGlobals());

/** A GamepadInput over the pads `list()` gives at each poll; what it sends, and when it says a pad was lost or found. */
function rig() {
  let pads: ReturnType<typeof padOf>[] = [];
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('navigator', { getGamepads: () => pads });
  const out: number[] = [];
  const told: string[] = [];
  const input = new GamepadInput(
    (code) => out.push(code),
    () => false,
    undefined,
    undefined,
    undefined,
    () => true,
    (lost) => told.push(lost ? 'lost' : 'found'),
  ) as unknown as { poll(now: number): void };
  let now = 0;
  const at = (list: ReturnType<typeof padOf>[], frames = 1) => {
    pads = list;
    for (let i = 0; i < frames; i++) input.poll((now += 16));
  };
  return { out, told, at };
}

/**
 * A controller lost (#40): tuono21's pad went silent mid-game - the browser itself no longer listed it - and came back
 * when power-cycled. What it held as it went is let go, the player told it was lost and told when it is back, and
 * the press that brings it back counts, though it is the one that was held when it went.
 */
describe('a controller lost and found again', () => {
  it('says it is lost when the pad played goes, and found when one is played again', () => {
    const { told, at } = rig();
    at([padOf([0])]); // A pressed: the pad played
    at([padOf()]);
    at([], 3); // gone
    expect(told).toEqual(['lost']);
    at([padOf([0])]); // back, A pressed
    expect(told).toEqual(['lost', 'found']);
  });

  it('counts the press that brings it back, though it is the way held when it went', () => {
    const { out, at } = rig();
    at([padOf([12])]); // up, held
    const before = out.length;
    at([], 2); // gone, up held as it went
    at([padOf([12])]); // back with up down: a press
    expect(out.slice(before)).toEqual([K.Up]);
  });

  it('counts a button held as it went, pressed again to bring it back', () => {
    const { out, at } = rig();
    at([padOf([0])]);
    at([], 2);
    at([padOf([0])]);
    expect(out).toEqual([Pad.A, Pad.A]);
  });

  it('repeats nothing while it is gone, and says nothing more than once', () => {
    const { out, told, at } = rig();
    at([padOf([12])], 2);
    const before = out.length;
    at([], 120); // two seconds gone
    expect(out.length).toBe(before);
    expect(told).toEqual(['lost']);
  });

  it('is lost when the pad played goes though another stays listed, the other at rest', () => {
    const { told, at } = rig();
    at([padOf([], 0), padOf([0], 1)]); // the second played
    at([padOf([], 0), padOf([], 1)]);
    at([padOf([], 0)]); // the second gone; a remote left at rest
    expect(told).toEqual(['lost']);
  });
});
