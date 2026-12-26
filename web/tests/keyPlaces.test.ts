import { afterEach, describe, expect, it } from 'vitest';
import { K, Pad } from '../src/game/io.ts';
import type { Platform } from '../src/game/io.ts';
import { asPad, getChar, getString, menuKey } from '../src/game/input.ts';
import { keyLabel, learnLayout } from '../src/game/keyPlaces.ts';
import { DEFAULTS, normaliseOptions } from '../src/game/settings.ts';
import { helpPages } from '../src/game/help.ts';
import { gameplayLines, systemLines } from '../src/game/menu.ts';
import { menuKey as pageMenuKey } from '../src/ui/pageMenu.ts';
import { newGame } from './helpers.ts';

/** A keydown as the browser gives it: what the key types (`key`), and where it is on the keyboard (`code`). */
const press = (key: string, code: string, ctrlKey = false) => ({ key, code, ctrlKey }) as KeyboardEvent;

/** A screen bare of its page (no canvas): what push, waitKey and typedAs need, set by hand (as awake.test.ts). */
const bare = async () => {
  const { Screen } = await import('../src/ui/screen.ts');
  const screen = Object.create(Screen.prototype) as InstanceType<typeof Screen>;
  Object.assign(screen, {
    keys: [],
    keyTimes: [],
    typedKeys: [],
    waiter: null,
    lastInput: performance.now(),
    restAfter: () => null,
    fb: { runes: { active: false } },
  });
  return screen;
};

/**
 * Issue #98: a French player's keyboard (AZERTY) types Z, Q, S and D where a US one has W, A, S and D. In Controller
 * input the pad's keys are read by their place on the keyboard, whatever they type; Classic's letters, and words
 * typed, are what the keys print.
 */
describe('the keyboard read by place in Controller input (#98)', () => {
  it('takes the key where W is on a US keyboard for up, though it types Z (AZERTY)', async () => {
    const { placedKey } = await import('../src/ui/screen.ts');
    const { g } = newGame();
    g.options.input = 'controller';
    const up = placedKey(press('z', 'KeyW'), true);
    expect(up).toEqual({ k: 0x77, typed: 0x7a });
    expect(asPad(g, up.k)).toBe(K.Up);
    expect(asPad(g, placedKey(press('q', 'KeyA'), true).k)).toBe(K.Left);
    expect(asPad(g, placedKey(press('a', 'KeyQ'), true).k)).toBe(Pad.X);
    expect(asPad(g, placedKey(press('w', 'KeyZ'), true).k)).toBe(Pad.A);
    // The shoulders and the punctuation by place too: AZERTY's ^ (a dead key, typing nothing alone) and ! and :.
    expect(asPad(g, placedKey(press('Dead', 'BracketLeft'), true).k)).toBe(Pad.LB);
    expect(asPad(g, placedKey(press('!', 'Slash'), true).k)).toBe(Pad.X);
    expect(asPad(g, placedKey(press(':', 'Period'), true).k)).toBe(Pad.Y);
  });

  it('leaves every other key as it types, and a Ctrl key its control code', async () => {
    const { placedKey } = await import('../src/ui/screen.ts');
    expect(placedKey(press('m', 'Semicolon'), true)).toEqual({ k: 0x6d, typed: 0x6d });
    expect(placedKey(press('ArrowUp', 'ArrowUp'), true)).toEqual({ k: K.Up, typed: K.Up });
    expect(placedKey(press('q', 'KeyA', true), true).k).toBe(0x11); // Ctrl+Q, as it types
  });

  it("reads Classic's letters as they type: AZERTY's A, where a US Q is, is Attack", async () => {
    const { placedKey } = await import('../src/ui/screen.ts');
    const { g, p } = newGame();
    const key = placedKey(press('a', 'KeyQ'), false);
    expect(key).toEqual({ k: 0x61, typed: 0x61 });
    expect(asPad(g, key.k)).toBe(0x61);
    p.keys.push(key.k);
    expect(await getChar(g)).toBe(0x41);
  });

  it('the screen gives the game the key by place, and what it typed to whoever asks (typedAs)', async () => {
    const screen = await bare();
    screen.push(0x77, true, false, 0x7a); // AZERTY's Z, where a US W is
    screen.push(0x20);
    expect(await screen.waitKey(() => undefined)).toBe(0x77);
    expect(screen.typedAs(0x77)).toBe(0x7a);
    expect(await screen.waitKey(() => undefined)).toBe(0x20);
    expect(screen.typedAs(0x20)).toBe(0x20);
    // A key read while the wait is already on (not queued) the same.
    const wait = screen.waitKey(() => undefined);
    screen.push(0x61, true, false, 0x71); // AZERTY's Q, where a US A is
    expect(await wait).toBe(0x61);
    expect(screen.typedAs(0x61)).toBe(0x71);
  });

  /** A platform whose keys came by place on an AZERTY (or QWERTZ) keyboard: `typed` what each typed. */
  const typing = (p: Platform, typed: Record<number, number>): void => {
    p.typedAs = (k) => typed[k] ?? k;
  };

  it('types words as their letters, not their places', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    // "ZA" on AZERTY: the keys where a US keyboard has W and Q.
    typing(p, { 0x77: 0x7a, 0x71: 0x61 });
    p.keys.push(0x77, 0x71, K.Enter);
    expect(await getString(g, 8)).toBe('ZA');
  });

  it("answers a menu's Y with the key that types Y, wherever it is (QWERTZ's, where a US Z is)", async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    typing(p, { 0x7a: 0x79 });
    p.keys.push(0x7a);
    expect(await menuKey(g, [0x59, 0x4e])).toBe(0x59);
  });

  it("drives the page's own boxes (the installer, the crash box) by place", () => {
    expect(pageMenuKey('z', 'KeyW')).toBe('up');
    expect(pageMenuKey('q', 'KeyA')).toBe('left');
    expect(pageMenuKey('w', 'KeyZ')).toBe(null);
    expect(pageMenuKey('ArrowDown', 'ArrowDown')).toBe('down');
  });
});

describe('the keys named as the keyboard prints them (Keyboard: Auto, QWERTY, AZERTY)', () => {
  afterEach(() => learnLayout({}));

  it('names the pad keys by layout', () => {
    expect(['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => keyLabel('qwerty', c)).join('')).toBe('WASD');
    expect(['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => keyLabel('azerty', c)).join('')).toBe('ZQSD');
    expect(['KeyZ', 'KeyQ', 'Slash', 'Period', 'BracketLeft'].map((c) => keyLabel('azerty', c))).toEqual(['W', 'A', '!', ':', '^']);
  });

  it("puts them in Help's keyboard page and the Snap attacks note", () => {
    const { g } = newGame();
    g.options.input = 'controller';
    const keyboard = (): string[] => helpPages(g).find((p) => p.title === 'The keyboard')?.lines ?? [];
    expect(keyboard()).toContain('WASD, arrows: d-pad');
    g.options.keyboard = 'azerty';
    expect(keyboard()).toContain('ZQSD, arrows: d-pad');
    expect(keyboard()).toContain('Enter, W: A');
    expect(keyboard()).toContain('A, !, C: X');
    const snap = gameplayLines(g).find((l) => l.label.startsWith('Snap attacks'));
    expect(snap?.note).toContain('keyboard A or C');
  });

  it('has a Keyboard line among the settings, turning Auto, QWERTY, AZERTY', async () => {
    const { g } = newGame();
    g.options.input = 'controller';
    expect(g.options.keyboard).toBe('auto');
    const line = () => systemLines(g).find((l) => l.label.startsWith('Keyboard:'));
    expect(line()?.label).toBe('Keyboard: Auto');
    await line()?.act?.();
    expect(line()?.label).toBe('Keyboard: QWERTY');
    await line()?.act?.();
    expect(line()?.label).toBe('Keyboard: AZERTY');
    await line()?.act?.();
    expect(line()?.label).toBe('Keyboard: Auto');
  });

  it("Auto names them as the browser's layout map says, where it has one", async () => {
    await learnLayout({
      keyboard: {
        getLayoutMap: async () =>
          new Map([
            ['KeyW', 'z'],
            ['KeyA', 'q'],
            ['KeyQ', 'a'],
            ['KeyZ', 'w'],
            ['BracketLeft', 'ü'], // nothing the game's letters can draw: the US key's name
          ]),
      },
    });
    expect(['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((c) => keyLabel('auto', c)).join('')).toBe('ZQSD');
    expect(keyLabel('auto', 'BracketLeft')).toBe('[');
    expect(keyLabel('qwerty', 'KeyW')).toBe('W'); // forced, whatever the browser says
  });

  it("Auto falls back to QWERTY's names with no layout map (Firefox, Safari), or one refused", async () => {
    await learnLayout({});
    expect(keyLabel('auto', 'KeyW')).toBe('W');
    await learnLayout({ keyboard: { getLayoutMap: () => Promise.reject(new Error('SecurityError')) } });
    expect(keyLabel('auto', 'KeyA')).toBe('A');
  });

  it('keeps the setting: Auto where none was saved, and for a value it does not know', () => {
    expect(DEFAULTS.keyboard).toBe('auto');
    expect(normaliseOptions({}).keyboard).toBeUndefined();
    expect(normaliseOptions({ keyboard: 'dvorak' as never }).keyboard).toBeUndefined();
    expect(normaliseOptions({ keyboard: 'azerty' }).keyboard).toBe('azerty');
  });
});
