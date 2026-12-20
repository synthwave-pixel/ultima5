import { describe, expect, it } from 'vitest';
import { FRAGMENT_SOURCE, type ScreenLook, nextLook, SCREEN_LOOKS, SHADER_PRESETS, validLook } from '../src/ui/shaders.ts';

describe('screen looks', () => {
  it('name only the looks there are', () => {
    for (const name of SCREEN_LOOKS) expect(validLook(name)).toBe(name);
    expect(validLook(42)).toBe('Off');
    expect(validLook('nonsense')).toBe('Off');
  });

  it('cycle through every look, or only the plain ones without WebGL', () => {
    const seen = new Set<string>();
    let look: ScreenLook = SCREEN_LOOKS[0];
    for (let i = 0; i < SCREEN_LOOKS.length; i++) {
      seen.add(look);
      look = nextLook(look, true);
    }
    expect(seen.size).toBe(SCREEN_LOOKS.length);
    expect(look).toBe(SCREEN_LOOKS[0]);
    expect(nextLook('Off', false)).toBe('Scanlines');
    expect(nextLook('Scanlines', false)).toBe('Off');
    expect(nextLook('Hyllian CRT', false)).toBe('Off');
  });

  it('give each shader look its own number, all of them known to the shader', () => {
    const numbers = Object.values(SHADER_PRESETS);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const n of numbers) expect(FRAGMENT_SOURCE).toContain(`u_preset == ${n}`);
  });
});
