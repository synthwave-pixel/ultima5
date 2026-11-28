import { afterEach, describe, expect, it, vi } from 'vitest';
import { K, Pad, TURN_LEFT } from '../src/game/io.ts';
import { GamepadInput } from '../src/ui/gamepad.ts';

/** A pad as the Gamepad API reports it: the standard buttons `down` pressed, the axes `axes`, at place `index`. */
const padOf = (down: number[] = [], axes = [0, 0, 0, 0], index = 0, id = 'pad') => ({
  connected: true,
  index,
  id,
  mapping: 'standard',
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })),
});
type FakePad = ReturnType<typeof padOf>;

afterEach(() => vi.unstubAllGlobals());

const PACE = 150;

/**
 * A GamepadInput over the pads set at each poll, the game always waiting for a key, two ways in turn and B repeating
 * where they would: what it sends, by poll, and a way to interrupt it as a key or a tap on the page does.
 */
function rig() {
  let pads: FakePad[] = [];
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('navigator', { getGamepads: () => pads });
  const out: number[] = [];
  const input = new GamepadInput(
    (code) => out.push(code),
    () => false,
    { pace: PACE, breaks: 0, waiting: () => true },
    () => true,
    () => true,
    () => true,
  );
  let now = 0;
  /** `list` for `ms` of polls, a frame each 16 ms; what was sent meanwhile. */
  const hold = (list: FakePad[], ms: number): number[] => {
    pads = list;
    const from = out.length;
    for (let t = 0; t < ms; t += 16) (input as unknown as { poll(now: number): void }).poll((now += 16));
    return out.slice(from);
  };
  return { out, hold, interrupt: () => input.interrupt(now) };
}

const count = (sent: number[], code: number): number => sent.filter((c) => c === code).length;

/**
 * A pad frozen with a way held (#40, and the Ultima III port's: a direction that went on 50 times and more after it
 * was let go): the browser goes on listing it as it was, so it cannot be told from a way truly held. Anything else the
 * player does - a key on the keyboard, a tap on the screen - stops what the pad holds from repeating, until it is let
 * go and pressed again. Another pad played takes over from it, as ever.
 */
describe('a pad holding a way, interrupted', () => {
  it('goes on repeating a way held, untouched - as a way truly held does', () => {
    const { hold } = rig();
    const sent = hold([padOf([12])], 3000);
    expect(count(sent, K.Up)).toBeGreaterThan(10);
  });

  it('stops repeating at a key or a tap, and repeats nothing more however long the pad holds it', () => {
    const { hold, interrupt } = rig();
    hold([padOf([12])], 1000);
    interrupt();
    expect(hold([padOf([12])], 5000)).toEqual([]);
  });

  it('counts the way again once it is let go and pressed: a press, then its repeats', () => {
    const { hold, interrupt } = rig();
    hold([padOf([12])], 1000);
    interrupt();
    hold([padOf([12])], 500);
    hold([padOf()], 100);
    const again = hold([padOf([12])], 1000);
    expect(again[0]).toBe(K.Up);
    expect(count(again, K.Up)).toBeGreaterThan(2);
  });

  it('counts another way pressed at once, the held one still down', () => {
    const { hold, interrupt } = rig();
    hold([padOf([14])], 1000); // left
    interrupt();
    const sent = hold([padOf([14, 12])], 100); // up as well: a new way
    expect(sent[0]).toBe(K.Up);
  });

  it('stops two ways held in turn, a diagonal', () => {
    const { hold, interrupt } = rig();
    const before = hold([padOf([12, 15])], 1500);
    expect(count(before, K.Up)).toBeGreaterThan(2);
    expect(count(before, K.Right)).toBeGreaterThan(2);
    interrupt();
    expect(hold([padOf([12, 15])], 3000)).toEqual([]);
  });

  it('stops B held passing again and again', () => {
    const { hold, interrupt } = rig();
    expect(count(hold([padOf([1])], 2000), Pad.B)).toBeGreaterThan(5);
    interrupt();
    expect(hold([padOf([1])], 3000)).toEqual([]);
  });

  it('stops the right stick held turning', () => {
    const { hold, interrupt } = rig();
    hold([padOf()], 100); // at rest first, so the stick is read
    expect(count(hold([padOf([], [0, 0, -1, 0])], 2000), TURN_LEFT)).toBeGreaterThan(2);
    interrupt();
    expect(hold([padOf([], [0, 0, -1, 0])], 3000)).toEqual([]);
  });

  it('stops the left stick held as a way', () => {
    const { hold, interrupt } = rig();
    hold([padOf()], 100);
    expect(count(hold([padOf([], [0, -1, 0, 0])], 2000), K.Up)).toBeGreaterThan(5);
    interrupt();
    expect(hold([padOf([], [0, -1, 0, 0])], 3000)).toEqual([]);
  });

  it('sends nothing of its own, and leaves a button pressed after it to count', () => {
    const { hold, interrupt } = rig();
    hold([padOf()], 100);
    interrupt();
    expect(hold([padOf()], 500)).toEqual([]);
    expect(hold([padOf([0])], 50)).toEqual([Pad.A]);
  });

  it("leaves a press on the pad be at a key in the same moment - Steam's layouts send both for one press", () => {
    const { hold, interrupt } = rig();
    hold([padOf()], 100);
    hold([padOf([12])], 48); // up pressed on the pad, and three frames on...
    interrupt(); // ...the keyboard's up for the same press
    expect(count(hold([padOf([12])], 2000), K.Up)).toBeGreaterThan(5);
  });

  it('stops a way held a quarter of a second and more, at a key', () => {
    const { hold, interrupt } = rig();
    hold([padOf()], 100);
    hold([padOf([12])], 300);
    interrupt();
    expect(hold([padOf([12])], 2000)).toEqual([]);
  });

  it('stops a way held though an axis of the pad wobbles - a trigger never at rest, a stick that drifts', () => {
    const { hold, interrupt } = rig();
    // Axis 2 a trigger resting at -1, wobbling across -0.5 every frame; axis 0 a stick drifting about its middle.
    let n = 0;
    const wobbly = (down: number[]) => padOf(down, [n % 2 ? 0.3 : -0.3, 0, n++ % 2 ? -0.4 : -0.6, 0]);
    for (let i = 0; i < 10; i++) hold([wobbly([])], 16);
    for (let i = 0; i < 40; i++) hold([wobbly([12])], 16); // up held, the axes wobbling all the while
    interrupt();
    let sent = 0;
    for (let i = 0; i < 150; i++) sent += hold([wobbly([12])], 16).length;
    expect(sent).toBe(0);
  });

  it('is taken over by another pad played, the frozen one left holding nothing', () => {
    const { hold } = rig();
    hold([padOf([12], undefined, 0, 'frozen'), padOf([], undefined, 1, 'mine')], 1000);
    // The player's own pad: A pressed, then let go. The frozen pad still says up.
    hold([padOf([12], undefined, 0, 'frozen'), padOf([0], undefined, 1, 'mine')], 50);
    const after = hold([padOf([12], undefined, 0, 'frozen'), padOf([], undefined, 1, 'mine')], 3000);
    expect(count(after, K.Up)).toBe(0);
  });
});

describe("the page's keys and taps", () => {
  const event = (type: string, repeat = false): Event => Object.assign(new Event(type), { repeat });

  it('interrupt the pad: a key pressed, or a tap or a click', async () => {
    const { interruptedBy } = await import('../src/ui/gamepad.ts');
    const target = new EventTarget();
    let interrupted = 0;
    interruptedBy(target, { interrupt: () => void interrupted++ });
    target.dispatchEvent(event('keydown'));
    target.dispatchEvent(event('pointerdown'));
    expect(interrupted).toBe(2);
  });

  it("leave it be at a key's own repeats, a key let go, or a pointer only moved", async () => {
    const { interruptedBy } = await import('../src/ui/gamepad.ts');
    const target = new EventTarget();
    let interrupted = 0;
    interruptedBy(target, { interrupt: () => void interrupted++ });
    target.dispatchEvent(event('keydown', true));
    target.dispatchEvent(event('keyup'));
    target.dispatchEvent(event('pointermove'));
    expect(interrupted).toBe(0);
  });

  it('listen no more once taken away', async () => {
    const { interruptedBy } = await import('../src/ui/gamepad.ts');
    const target = new EventTarget();
    let interrupted = 0;
    const stop = interruptedBy(target, { interrupt: () => void interrupted++ });
    stop();
    target.dispatchEvent(event('keydown'));
    expect(interrupted).toBe(0);
  });
});
