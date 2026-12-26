import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appearanceLines, gameplayLines, WIDTH, wrap } from '../src/game/menu.ts';
import { chooseCharacter, charKey, newCharacter } from '../src/game/characters.ts';
import type { Game } from '../src/game/game.ts';
import { U5_LOOK_SHADERS } from '../src/game/lookShaders.ts';
import {
  ALL_TILES,
  DEFAULTS,
  loadOptions,
  normaliseOptions,
  saveOptions,
  SHADER_CHOICES,
  shaderOf,
  takeLook,
  TILES,
  useLookShaders,
  type Options,
  type ShaderChoice,
  type Tiles,
} from '../src/game/settings.ts';
import { gameSettings } from '../src/game/u4Import.ts';
import { SHADER_NAMES, SHADERS, VERTEX_SOURCE } from '../src/shaders/index.ts';
import { newGame } from './helpers.ts';

/**
 * Appearance's Shader (Ultima IV's v1.0.18, after Ultima III's v1.0.96): Off, Scanlines or one of the screen shaders,
 * each look starting with its own and any choosable after, one for both interfaces; a player from before goes on seeing
 * what their Scanlines setting showed, until they change the shader or the look.
 */

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  chooseCharacter(null);
  useLookShaders(U5_LOOK_SHADERS);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
});
afterEach(() => {
  useLookShaders(null);
  chooseCharacter(null);
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

const game = (o: Partial<Options> = {}): Game => {
  const { g } = newGame();
  g.options = { ...DEFAULTS, ...o };
  return g;
};
const line = (g: Game, name: string) => appearanceLines(g).find((l) => l.label.startsWith(`${name}:`))!;

describe('the shaders', () => {
  it('are GLSL ES 3.00 fragment programs with the inputs the overlay sets', () => {
    expect(VERTEX_SOURCE.startsWith('#version 300 es')).toBe(true);
    for (const name of SHADER_NAMES) {
      const source: string = SHADERS[name];
      expect(source.startsWith('#version 300 es'), name).toBe(true);
      for (const input of ['u_game', 'u_letters', 'u_hasLetters', 'u_gameSize', 'u_grid', 'o_color']) expect(source, name).toContain(input);
    }
  });
});

describe('the Shader setting', () => {
  it("starts each look with its own, Ultima IV's choices", () => {
    expect(U5_LOOK_SHADERS.starts).toEqual({
      'modern-pc': 'Aperture grille',
      'pc-ega': 'Hyllian CRT',
      'pc-cga': 'Sameboy LCD',
      'pc-vga': 'Soft glow',
      apple2: 'Hyllian CRT',
      apple2e: 'Aperture grille',
      apple2c: 'Aperture grille',
      x68k: 'Aperture grille',
      'x68k-original': 'Aperture grille',
      c64: 'Aperture grille',
    });
    expect(Object.keys(U5_LOOK_SHADERS.starts).sort()).toEqual([...ALL_TILES].sort());
    expect(U5_LOOK_SHADERS.lined).toEqual([]);
    // A new player: the default look's own.
    expect(shaderOf({ ...DEFAULTS })).toBe(U5_LOOK_SHADERS.starts[DEFAULTS.tiles]);
  });

  it('changing the look brings its shader, whatever was chosen before', () => {
    const g = game({ shader: 'Soft glow' });
    for (let i = 0; i < TILES.length; i++) {
      void line(g, 'Look').act?.();
      expect(g.options.shader, g.options.tiles).toBe(U5_LOOK_SHADERS.starts[g.options.tiles]);
    }
  });

  it('another is chosen after, through every choice, under any look', () => {
    for (const tiles of ['apple2', 'c64', 'modern-pc', 'x68k'] as Tiles[]) {
      const g = game({ tiles, shader: 'Off' });
      const seen = SHADER_CHOICES.map(() => {
        const now = line(g, 'Shader');
        expect(now.note).toBeTruthy();
        void now.act?.();
        return now.label;
      });
      expect(seen, tiles).toEqual(SHADER_CHOICES.map((c) => `Shader: ${c === 'Aperture grille' ? 'Aperture' : c}`));
      expect(g.options).toMatchObject({ shader: 'Off', tiles });
    }
  });

  it("fits the menu: each choice's line whole, its note in the four rows under the list", () => {
    for (const shader of SHADER_CHOICES) {
      const l = line(game({ shader }), 'Shader');
      expect(l.label.length, l.label).toBeLessThanOrEqual(WIDTH);
      expect(wrap(l.note ?? '').length, l.note).toBeLessThanOrEqual(4);
    }
  });

  it('is in place of Scanlines', () => {
    expect(line(game(), 'Scanlines')).toBeUndefined();
    expect(line(game(), 'Shader')).toBeDefined();
  });

  it('offers and shows only Off and Scanlines where the shaders cannot run, the choice itself kept', () => {
    const g = game({ tiles: 'c64', shader: 'Aperture grille' });
    g.hooks.shadersRun = () => false;
    expect(line(g, 'Shader').label).toBe('Shader: Scanlines');
    expect(g.options.shader).toBe('Aperture grille');
    void line(g, 'Shader').act?.();
    expect(g.options.shader).toBe('Off');
    void line(g, 'Shader').act?.();
    expect(g.options.shader).toBe('Scanlines');
  });

  it('is one for both interfaces: switching keeps it, unless the look changes too', async () => {
    const g = game({ tiles: 'c64', shader: 'Soft glow' });
    await gameplayLines(g)
      .find((l) => l.label.startsWith('Interface:'))!
      .act?.();
    expect(g.options).toMatchObject({ tileSet: 'original', tiles: 'c64', shader: 'Soft glow' });
    const o: Options = { ...DEFAULTS };
    takeLook(o, 'pc-ega');
    expect(o).toMatchObject({ tiles: 'pc-ega', shader: 'Hyllian CRT' });
    o.shader = 'CRT';
    takeLook(o, 'pc-ega'); // the look it has already: nothing changed
    expect(o.shader).toBe('CRT');
  });
});

describe('a player from before the Shader setting', () => {
  const was = (o: Partial<Options>) => normaliseOptions(o).shader;

  it('keeps the scanlines they had, on or off, by the interface they are in', () => {
    expect(was({ tileSet: 'original', tiles: 'c64', scanlines: false, pcScanlines: true })).toBe('Scanlines');
    expect(was({ tileSet: 'original', tiles: 'c64', scanlines: true, pcScanlines: false })).toBe('Off');
    expect(was({ tileSet: 'standard', tiles: 'c64', scanlines: false, pcScanlines: true })).toBe('Off');
    expect(was({ tileSet: 'standard', tiles: 'modern-pc', scanlines: true, pcScanlines: false })).toBe('Scanlines');
    // Ultima V had no look always lined: the Apple looks as the setting says.
    expect(was({ tileSet: 'original', tiles: 'apple2e', scanlines: false, pcScanlines: false })).toBe('Off');
  });

  it('in Remastered goes on plain, as the default Scanlines (off) showed', () => {
    expect(was({ tileSet: 'standard', tiles: 'modern-pc' })).toBe('Off');
  });

  it('a choice kept is kept; one this build has not is as if none were', () => {
    expect(was({ tileSet: 'original', tiles: 'c64', pcScanlines: true, shader: 'Off' })).toBe('Off');
    expect(was({ tileSet: 'original', tiles: 'c64', pcScanlines: false, shader: 'Vectrex' as ShaderChoice })).toBe('Off');
  });

  it('settings that say nothing of the look say nothing of the shader', () => {
    expect(normaliseOptions({ rules: 'story' })).toEqual({ rules: 'story' });
  });

  it("a character's record is read so, and a change of look then brings the look's own", () => {
    const id = newCharacter();
    chooseCharacter(id);
    store.set(charKey(id, 'settings'), JSON.stringify({ ...DEFAULTS, tileSet: 'original', tiles: 'c64', pcScanlines: true }));
    const o = loadOptions();
    expect(shaderOf(o)).toBe('Scanlines');
    takeLook(o, 'pc-cga');
    saveOptions(o);
    expect(loadOptions()).toMatchObject({ tiles: 'pc-cga', shader: 'Sameboy LCD' });
  });
});

describe('an Ultima IV Avatar imported', () => {
  it('brings the shader it was played with', () => {
    expect(gameSettings({ tileSet: 'original', tiles: 'c64', shader: 'CRT' })).toMatchObject({ tiles: 'c64', shader: 'CRT' });
  });

  it('from before Ultima IV had shaders, what its scanlines showed', () => {
    expect(gameSettings({ tileSet: 'original', tiles: 'pc-ega', scanlines: false, pcScanlines: true })).toMatchObject({
      shader: 'Scanlines',
    });
    expect(gameSettings({ tileSet: 'standard', tiles: 'apple2', scanlines: false })).toMatchObject({ tiles: 'apple2', shader: 'Off' });
  });

  it("in Upgrade VGA, which Ultima V has not: the interface's first look, and that look's shader", () => {
    expect(gameSettings({ tileSet: 'standard', tiles: 'pc-vga', shader: 'Soft glow' })).toMatchObject({
      tiles: 'modern-pc',
      shader: 'Aperture grille',
    });
    expect(gameSettings({ tileSet: 'original', tiles: 'pc-vga', shader: 'Soft glow' })).toMatchObject({
      tiles: 'pc-ega',
      shader: 'Hyllian CRT',
    });
  });
});
