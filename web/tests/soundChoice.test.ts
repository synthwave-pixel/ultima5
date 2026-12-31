import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { chooseCharacter } from '../src/game/characters.ts';
import { audioLines } from '../src/game/menu.ts';
import { DEFAULTS, EFFECTS_CHOICES, effectsOf, loadOptions, SETTINGS_KEY, SOUND_CHOICES, soundtrackOf } from '../src/game/settings.ts';
import { newGame } from './helpers.ts';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  chooseCharacter(null);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});
afterEach(() => delete (globalThis as { localStorage?: unknown }).localStorage);

const MUSIC = ['classical', 'electronic', 'ambient', 'upgrade'] as const;

describe('the Music and Sound FX settings', () => {
  it('are Classical, its effects matched, to begin with', () => {
    expect(DEFAULTS).toMatchObject({ soundChoice: 'classical', effectsChoice: 'match' });
    expect(SOUND_CHOICES).toEqual(MUSIC);
    expect(EFFECTS_CHOICES).toEqual(['match', 'classical', 'electronic', 'ambient', 'speaker']);
  });

  it('play each music as its soundtrack, and matched effects as its own suite, the Upgrade’s the PC speaker', () => {
    expect(MUSIC.map((c) => soundtrackOf(c))).toEqual(['classical', 'electronic', 'remastered', 'original']);
    expect(MUSIC.map((soundChoice) => effectsOf({ soundChoice, effectsChoice: 'match' }))).toEqual([
      'classical',
      'electronic',
      'ambient',
      'original',
    ]);
  });

  it('play the effects chosen over any music', () => {
    for (const soundChoice of MUSIC)
      expect(
        (['classical', 'electronic', 'ambient', 'speaker'] as const).map((effectsChoice) => effectsOf({ soundChoice, effectsChoice })),
        soundChoice,
      ).toEqual(['classical', 'electronic', 'ambient', 'original']);
  });

  it('leave settings kept before Sound FX sounding as they did: matched', () => {
    for (const soundChoice of MUSIC) {
      store.set(SETTINGS_KEY, JSON.stringify({ soundChoice }));
      expect(loadOptions()).toMatchObject({ soundChoice, effectsChoice: 'match' });
    }
  });

  it('keep the effects chosen, and take one this build does not have as matched', () => {
    store.set(SETTINGS_KEY, JSON.stringify({ soundChoice: 'upgrade', effectsChoice: 'ambient' }));
    expect(loadOptions()).toMatchObject({ soundChoice: 'upgrade', effectsChoice: 'ambient' });
    store.set(SETTINGS_KEY, JSON.stringify({ soundChoice: 'upgrade', effectsChoice: 'kazoo' }));
    expect(loadOptions()).toMatchObject({ soundChoice: 'upgrade', effectsChoice: 'match' });
  });

  it('take a player’s old soundtrack as their Music, and drop the old effects set', () => {
    for (const [musicVoice, soundChoice] of [
      ['classical', 'classical'],
      ['electronic', 'electronic'],
      ['remastered', 'ambient'],
      ['original', 'upgrade'],
    ]) {
      store.set(SETTINGS_KEY, JSON.stringify({ musicVoice, soundSet: 'original' }));
      const o = loadOptions();
      expect(o.soundChoice, musicVoice).toBe(soundChoice);
      expect(o.effectsChoice, musicVoice).toBe('match');
      expect(o).not.toHaveProperty('soundSet');
      expect(o).not.toHaveProperty('musicVoice');
    }
    store.set(SETTINGS_KEY, JSON.stringify({}));
    expect(loadOptions().soundChoice).toBe('classical');
    store.set(SETTINGS_KEY, JSON.stringify({ soundChoice: 'kazoo' }));
    expect(loadOptions().soundChoice).toBe('classical');
  });

  it('are a line each in Audio, each cycling its own choices alone, within the menu’s width', () => {
    const { g } = newGame();
    const labels = (): string[] => audioLines(g).map((l) => l.label);
    const start = ['Back', 'Music: Classical', 'Music level: 60%', 'Sound FX: Match music', 'Sound FX level: 80%'];
    expect(labels()).toEqual(start);
    for (const [at, want] of [
      [1, ['Music: Classical', 'Music: Electronic', 'Music: Ambient', 'Music: Upgrade (2001)']],
      [3, ['Sound FX: Match music', 'Sound FX: Classical', 'Sound FX: Electronic', 'Sound FX: Ambient', 'Sound FX: PC speaker']],
    ] as const) {
      for (const label of want) {
        const line = audioLines(g)[at];
        expect(line.label).toBe(label);
        expect(line.label.length).toBeLessThanOrEqual(21);
        expect(line.note?.length ?? 0).toBeGreaterThan(0);
        expect(labels().filter((_, i) => i !== at)).toEqual(start.filter((_, i) => i !== at));
        void line.act?.();
      }
      expect(labels()).toEqual(start); // round again
    }
  });
});
