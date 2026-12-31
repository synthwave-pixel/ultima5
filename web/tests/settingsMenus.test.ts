import { describe, expect, it } from 'vitest';
import { Pad } from '../src/game/io.ts';
import { audioLines, editionLines, pauseMenu, settingLines } from '../src/game/menu.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/** A line's name, without its state ("UX: Modern" is UX). */
const names = (labels: string[]): string[] => labels.map((l) => l.replace(/:.*$/, ''));

/**
 * The settings at the title and in play (menu.ts), laid out as the Ultima IV port's (the owner's, 2026-12-26): the same
 * lists either way - Audio, Gameplay, Appearance and System, the title's Settings or the Pause menu - the music and sound
 * in Audio alone.
 */
describe('the settings, at the title and in play', () => {
  it("open the same lists from the title's Settings as from the Pause menu", async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    const opens = ['Audio', 'Gameplay', 'Appearance', 'System'];
    expect(names(settingLines(g).map((l) => l.label))).toEqual(['Back', ...opens]);
    let pause: string[] = [];
    p.next = () => {
      pause = g.menuShown?.labels ?? pause;
      return Pad.B;
    };
    await pauseMenu(g);
    expect(pause.filter((l) => opens.includes(l))).toEqual(opens);
  });

  it('keep the music and sound in Audio: none of it in Settings, nor on the Pause menu, which opens Audio', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    expect(names(audioLines(g).map((l) => l.label))).toEqual(['Back', 'Music', 'Music level', 'Sound FX', 'Sound FX level']);
    expect(settingLines(g).some((l) => /^(Music|Sound)/.test(l.label))).toBe(false);
    let pause: string[] = [];
    p.next = () => {
      pause = g.menuShown?.labels ?? pause;
      return Pad.B;
    };
    await pauseMenu(g);
    expect(pause).toContain('Audio');
    expect(pause.some((l) => /^(Music|Sound)/.test(l))).toBe(false);
  });
});

/** The edition's name and version (menu.ts editionLines), at Manage Saves' foot, at the title and in play: grey, unselectable, each fitting the menu. */
describe('the Enhanced Edition in Manage Saves', () => {
  it('is its name and then the version the page gives, greyed and unselectable, each within the menu', () => {
    const { g } = newGame();
    g.hooks.version = () => '1.1.200';
    const [name, version] = editionLines(g);
    expect([name?.label, version?.label]).toEqual(['Enhanced Edition', 'Version 1.1.200']);
    for (const line of [name, version]) {
      expect(line?.enabled).toBe(false);
      expect(line?.rest).not.toBe(true);
      expect(line.label.length).toBeLessThanOrEqual(21);
    }
  });

  it('says the name alone where the page has no version (the web)', () => {
    const { g } = newGame();
    g.hooks.version = () => undefined;
    expect(editionLines(g).map((l) => l.label)).toEqual(['Enhanced Edition']);
  });

  it("ends the title's Manage Saves", async () => {
    const { g, p } = newGame();
    g.hooks.version = () => '1.1.200';
    let labels: string[] = [];
    p.next = () => {
      labels = g.menuShown?.labels ?? labels;
      return Pad.B;
    };
    const { manageSavesMenu } = await import('../src/game/characterMenu.ts');
    await manageSavesMenu(g, async () => {});
    expect(labels.slice(-2)).toEqual(['Enhanced Edition', 'Version 1.1.200']);
  });
});
