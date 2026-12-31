import { describe, expect, it } from 'vitest';
import { getChar, getCommandKey } from '../src/game/input.ts';
import { K, LOST_FOCUS, Pad } from '../src/game/io.ts';
import { pauseMenu } from '../src/game/menu.ts';
import { appQuit } from '../src/ui/platform.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';
import { Win } from '../src/game/frame.ts';

/** The Pause menu (the ultima3 port's): what opens it, what it holds, and what left the command menu for it. */
describe('the Pause menu', () => {
  it('opens when the window loses focus at the command prompt, and the prompt waits on after it', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    const seen: string[] = [];
    p.keys.push(LOST_FOCUS);
    p.next = () => {
      const m = g.menuShown;
      if (m) {
        seen.push(m.title);
        expect(g.paused).toBe(true);
        return Pad.B; // back to the game
      }
      return Pad.Y;
    };
    expect(await getCommandKey(g, 'town')).toBe(0x43); // Y, pressed after, is Cast as ever
    expect(seen).toEqual(['Paused']);
    expect(g.paused).toBe(false);
    expect(g.awaitingCommand).toBe(false);
  });

  it("opens on a keyboard's Escape in a fight too, read as a controller; Classic's Escape there is 1988's", async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    const seen: string[] = [];
    p.keys.push(K.Escape);
    p.next = () => {
      const m = g.menuShown;
      if (m) {
        seen.push(m.title);
        return Pad.B;
      }
      return Pad.Y;
    };
    expect(await getCommandKey(g, 'combat')).toBe(0x43);
    expect(seen).toEqual(['Paused']);
    g.options.input = 'letters';
    p.keys.push(K.Escape);
    expect(await getCommandKey(g, 'combat')).toBe(K.Escape);
    expect(seen).toEqual(['Paused']);
  });

  it("offers Manage Saves' Load a save in a fight, where saving is greyed, and not inside a command", async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.input = 'controller';
    const offered = (): Record<string, boolean> => {
      const m = g.menuShown!;
      return Object.fromEntries(m.labels.map((l, i) => [l, m.enabled[i]]));
    };
    let seen: Record<string, boolean> = {};
    let paused: Record<string, boolean> = {};
    let opened = false;
    p.next = () => {
      const m = g.menuShown!;
      if (m.title === 'Paused') {
        paused = offered();
        if (opened) return Pad.B;
        if (m.labels[m.at] !== 'Manage Saves') return K.Down;
        opened = true;
        return Pad.A;
      }
      seen = offered();
      return Pad.B;
    };
    g.s.mapId = 0xff;
    await pauseMenu(g);
    expect(seen['Load a save']).toBe(true);
    expect(paused['Save game']).toBe(false);
    opened = false;
    await pauseMenu(g, true);
    expect(seen['Load a save']).toBe(false);
  });

  it("saves from Save game there and then, without 1988's Quit prompt, which Q keeps", async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.input = 'controller';
    const { processCommand } = await import('../src/game/commands.ts');
    const { SAVE_NOW } = await import('../src/game/io.ts');
    let asked = false;
    p.next = () => {
      asked = true;
      return Pad.B;
    };
    const from = p.log.length;
    await processCommand(g, SAVE_NOW);
    const said = p.log.slice(from);
    expect(said).toContain('Saving');
    expect(said).not.toContain('Quit');
    expect(said).not.toContain('Save game?');
    expect(asked).toBe(false);
    await processCommand(g, 0x51); // Q, Classic's: asked, as ever
    expect(p.log.slice(from)).toMatch(/Quit:\s*Save game\?/);
  });

  it('lets a lost focus pass anywhere but the command prompt', async () => {
    const { g, p } = newGame();
    p.keys.push(LOST_FOCUS, 0x41);
    expect(await getChar(g)).toBe(0x41);
    expect(g.menuShown).toBeNull();
  });

  it('marks the command prompt as waiting only while it waits for its key', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    const during: boolean[] = [];
    p.next = () => {
      during.push(g.awaitingCommand);
      return Pad.X;
    };
    await getCommandKey(g, 'town');
    expect(during).toEqual([true]);
    expect(g.awaitingCommand).toBe(false);
  });

  it("says what each of Auto combat's choices does at the list's foot, whole", async () => {
    const notes = {
      off: 'Off: you play every turn of the party.',
      allies: 'Allies: Play the Avatar only. Press Pass twice to cancel.',
      all: 'All: Game plays everyone. Press Pass twice to cancel.',
    } as const;
    for (const mode of ['off', 'allies', 'all'] as const) {
      const { g, p } = newGame();
      journeyOnward(g);
      g.options.input = 'controller';
      g.options.autoCombat = mode;
      let foot = '';
      p.next = () => {
        const m = g.menuShown!;
        // Gameplay from the Pause menu, then the bar on Auto combat there.
        if (m.title === 'Paused') return foot ? Pad.B : m.labels[m.at] === 'Gameplay' ? Pad.A : K.Down;
        if (!m.labels[m.at].startsWith('Auto combat')) return K.Down;
        foot = p.rows
          .slice(14, 24)
          .map((r) => r.slice(0, 24).join('').trim())
          .join(' ');
        return Pad.B;
      };
      await pauseMenu(g);
      expect(foot.replace(/\s+/g, ' '), mode).toContain(notes[mode]);
    }
  });

  it("holds Auto combat in Gameplay (the Ultima IV port's layout), turned on and off in place; the command menu no longer offers it, Pass, Pause or saving", async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    g.options.autoCombat = 'off';
    const labels: string[][] = [];
    let paused: string[] = [];
    let step = 0;
    p.next = () => {
      const m = g.menuShown!;
      if (m.title === 'Paused') {
        paused = [...m.labels];
        if (step > 0) return Pad.B;
        return m.labels[m.at] === 'Gameplay' ? Pad.A : K.Down;
      }
      labels.push([...m.labels]);
      const want = m.labels.findIndex((l) => l.startsWith('Auto combat'));
      if (step === 0 && m.at !== want) return K.Down;
      if (step++ === 0) return Pad.A;
      return Pad.B;
    };
    expect(await pauseMenu(g)).toBe(0);
    expect(g.options.autoCombat).toBe('allies'); // Off, then Allies, then All
    expect(labels[0]).toContain('Auto combat: Off');
    expect(labels.at(-1)).toContain('Auto combat: Allies');
    expect(paused).toEqual(expect.arrayContaining(['Resume', 'Save game', 'Save and quit']));
    expect(paused.some((l) => l.startsWith('Auto combat'))).toBe(false);

    const { commandMenu } = await import('../src/game/offers.ts');
    for (const where of ['town', 'combat'] as const) {
      g.commandPrompt = where;
      let offered: string[] = [];
      p.next = () => {
        offered = [...g.menuShown!.labels];
        return Pad.B;
      };
      await commandMenu(g);
      for (const gone of ['Pass', 'Pause', 'Save game']) expect(offered, where).not.toContain(gone);
      expect(
        offered.some((l) => l.startsWith('Auto combat')),
        where,
      ).toBe(false);
    }
  });
});

describe('Quit on the title menu', () => {
  it('is offered by the desktop app (its app: scheme) and the Android app (Capacitor), never by a browser tab', () => {
    let closed = 0;
    let exited = 0;
    const close = () => closed++;
    appQuit('app:', close)?.();
    expect(closed).toBe(1);
    const android = { isNativePlatform: () => true, Plugins: { App: { exitApp: () => exited++ } } };
    appQuit('https:', close, android)?.();
    expect(exited).toBe(1);
    expect(appQuit('https:', close)).toBeUndefined(); // the site
    expect(appQuit('http:', close)).toBeUndefined();
    // A web page with no native bridge, or an app without the App plugin, has none either.
    expect(appQuit('https:', close, { isNativePlatform: () => false, Plugins: android.Plugins })).toBeUndefined();
    expect(appQuit('https:', close, { isNativePlatform: () => true, Plugins: {} })).toBeUndefined();
  });
});

describe('Party order, in the Pause menu', () => {
  /** The Pause menu's lines as shown, the bar taken to Party order and A pressed there; what the menu returned. */
  const pick = async (g: ReturnType<typeof newGame>['g'], p: ReturnType<typeof newGame>['p'], midCommand = false) => {
    const seen: { line: { enabled: boolean; dim: boolean } | null; notes: string } = { line: null, notes: '' };
    p.next = () => {
      const m = g.menuShown!;
      const at = m.labels.indexOf('Party order');
      if (m.at !== at) return K.Down;
      seen.line = { enabled: m.enabled[at], dim: m.dim[at] };
      seen.notes = p.rows.map((r) => r.join('')).join(' ');
      // Greyed, A does nothing: B leaves.
      return seen.line.enabled ? Pad.A : Pad.B;
    };
    const key = await pauseMenu(g, midCommand);
    return { key, ...seen };
  };

  it('sits below Resume, and leaves the menu with New order’s key, the command asking which two to swap', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.input = 'controller';
    expect(g.s.partySize).toBeGreaterThanOrEqual(3);
    const { key, line } = await pick(g, p);
    expect(line).toEqual({ enabled: true, dim: false });
    expect(key).toBe(0x4e); // N: New order (commands.ts)
  });

  it('is greyed, saying why, inside a command and with no two companions to swap', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.input = 'controller';
    let r = await pick(g, p, true);
    expect(r.line?.enabled).toBe(false);
    expect(r.key).toBe(0);
    g.s.partySize = 2;
    r = await pick(g, p);
    expect(r.line?.enabled).toBe(false);
    expect(r.notes.replace(/\s+/g, ' ')).toContain('Needs two companions to swap');
  });
});

describe("the Pause menu's lists", () => {
  it("lay the screen out again when Appearance's Interface is changed in play: Retro's log two rows lower", async () => {
    const { g, p } = newGame();
    Object.assign(g.options, { input: 'controller', tileSet: 'standard', tiles: 'c64' });
    g.inPlay = true;
    const { relayout } = await import('../src/game/layout.ts');
    await relayout(g); // Enhanced's windows to begin from
    const top = (): number => (g.text as unknown as { windows: { top: number }[] }).windows[Win.messages].top;
    expect(top()).toBe(9);
    let switched = false;
    p.next = () => {
      const m = g.menuShown;
      if (!m) return Pad.B;
      if (m.title === 'Paused') return switched ? Pad.B : m.labels[m.at] === 'Appearance' ? Pad.A : K.Down;
      if (m.title === 'Appearance') {
        if (switched) return Pad.B;
        if (m.labels[m.at].startsWith('Interface:')) {
          switched = true;
          return Pad.A;
        }
        return K.Down;
      }
      return Pad.B;
    };
    await pauseMenu(g);
    expect(g.options.tileSet).toBe('original');
    expect(top()).toBe(0xb);
  });

  it('lays the settings out as the Ultima IV port does: Audio, Gameplay, Appearance (the interface first), System, Manage Saves', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    g.lastSource = 'keyboard';
    let paused: string[] = [];
    p.next = () => {
      paused = [...g.menuShown!.labels];
      return Pad.B;
    };
    await pauseMenu(g);
    expect(paused.slice(0, 7)).toEqual(['Resume', 'Party order', 'Audio', 'Gameplay', 'Appearance', 'System', 'Manage Saves']);
    for (const gone of ['Journal', 'Map', 'Settings', 'Load a save']) expect(paused).not.toContain(gone);
    expect(paused.some((l) => l.startsWith('Auto combat'))).toBe(false);
    const { appearanceMenuLines, audioLines, gameplayLines, settingLines, systemLines } = await import('../src/game/menu.ts');
    const name = (l: { label: string }): string => l.label.replace(/:.*/, '');
    expect(audioLines(g).map((l) => l.label)).toEqual([
      'Back',
      'Music: Classical',
      'Music level: 60%',
      'Sound FX: Match music',
      'Sound FX level: 80%',
    ]);
    expect(gameplayLines(g).map(name)).toEqual(['Back', 'Rules', 'Auto combat', 'Quick fights', 'Snap attacks', 'Snap targets']);
    expect(appearanceMenuLines(g).map(name)).toEqual([
      'Back',
      'Interface',
      'Look',
      'Status letters',
      'Font',
      'Dialog',
      'Scanlines',
      'Smooth motion',
    ]);
    expect(systemLines(g).map(name)).toEqual(['Back', 'Input', 'Keyboard', 'Max input', 'Auto Pause', 'Battery saver']);
    // At the title, Settings holds every list (no settings split in Ultima V: they are the chosen character's).
    expect(settingLines(g).map(name)).toEqual(['Back', 'Audio', 'Gameplay', 'Appearance', 'System']);
  });

  it('opens Manage Saves in play: Load a save, Export and Import, and the edition, greyed', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.input = 'controller';
    g.hooks.version = () => '1.1.300';
    let managed: { labels: string[]; enabled: boolean[] } | null = null;
    p.next = () => {
      const m = g.menuShown!;
      if (m.title === 'Paused') return managed ? Pad.B : m.labels[m.at] === 'Manage Saves' ? Pad.A : K.Down;
      managed = { labels: [...m.labels], enabled: [...m.enabled] };
      return Pad.B;
    };
    await pauseMenu(g);
    expect(managed!.labels).toEqual([
      'Back',
      'Load a save',
      'Export saved game',
      'Import saved game',
      'Enhanced Edition',
      'Version 1.1.300',
    ]);
    expect(managed!.enabled.slice(-2)).toEqual([false, false]);
  });

  it("dials Music down to Off from Pause's Audio, heard as it turns, kept and taken up", async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    const applied: number[] = [];
    g.hooks.applyOptions = (o) => applied.push(o.musicLevel);
    let step = 0;
    p.next = () => {
      const m = g.menuShown!;
      if (m.title === 'Music level') return step++ < 6 ? K.Down : Pad.A;
      // Audio, then its Music level line.
      const want = m.labels.findIndex((l) => (m.title === 'Paused' ? l === 'Audio' : l.startsWith('Music level')));
      if (step === 0 && m.at !== want) return K.Down;
      return step === 0 ? Pad.A : Pad.B;
    };
    await pauseMenu(g);
    expect(g.options.musicLevel).toBe(0);
    expect(applied.slice(0, 6)).toEqual([5, 4, 3, 2, 1, 0]); // heard at each step
    expect(applied.at(-1)).toBe(0);
  });

  it('steps a level a tenth with left and right, as with up and down: one press never runs it from Off to 100%', async () => {
    for (const [line, level] of [
      ['Music level', 'musicLevel'],
      ['Sound FX level', 'effectsLevel'],
    ] as const) {
      const { g, p } = newGame();
      g.options.input = 'controller';
      g.options[level] = 0;
      const dial = [K.Right, K.Right, K.Left, Pad.A];
      let dialled = false;
      p.next = () => {
        const m = g.menuShown!;
        if (m.title === line) {
          dialled = true;
          return dial.shift()!;
        }
        const want = m.labels.findIndex((l) => (m.title === 'Paused' ? l === 'Audio' : l.startsWith(line)));
        if (!dialled && m.at !== want) return K.Down;
        return dialled ? Pad.B : Pad.A;
      };
      await pauseMenu(g);
      expect(g.options[level], line).toBe(1);
    }
  });

  it("keeps the music paused under the Sound FX level's dial, the effects it plays heard, the menu held throughout", async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    const holds: boolean[] = [];
    const heard: boolean[] = [];
    g.sound.setHeld = (_reason, held) => void holds.push(held);
    g.sound.hearMusic = (on) => void heard.push(on);
    let step = 0;
    let during: boolean[] = [];
    let musicUnderDial: boolean | undefined;
    p.next = () => {
      const m = g.menuShown!;
      if (m.title === 'Sound FX level') {
        during = [...holds];
        musicUnderDial = heard[heard.length - 1];
        return step++ < 2 ? K.Down : Pad.A;
      }
      const want = m.labels.findIndex((l) => (m.title === 'Paused' ? l === 'Audio' : l.startsWith('Sound FX level')));
      if (step === 0 && m.at !== want) return K.Down;
      return step === 0 ? Pad.A : Pad.B;
    };
    await pauseMenu(g);
    expect(during).toEqual([true, true]); // the Pause menu and Audio hold the music, and the dial lets nothing go
    expect(holds).toEqual([true, true, false, false]); // Audio's let go as it closes, the Pause menu's at Resume
    expect(heard).toContain(true); // heard as the bar passed the Music level line
    expect(musicUnderDial).toBe(false); // but not under the Sound FX level's dial
    expect(heard[heard.length - 1]).toBe(false);
  });

  it('cycles the Music line through the four, each named within the menu’s width', async () => {
    const { audioLines } = await import('../src/game/menu.ts');
    const { g } = newGame();
    const music = () => audioLines(g).find((l) => l.label.startsWith('Music:'))!;
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const line = music();
      seen.push(line.label);
      expect(line.label.length).toBeLessThanOrEqual(21);
      await line.act?.();
    }
    expect(seen).toEqual(['Music: Classical', 'Music: Electronic', 'Music: Ambient', 'Music: Upgrade (2001)']);
    expect(music().label).toBe('Music: Classical'); // round again
  });

  it('touches no hold at the title, where nothing is held', async () => {
    const { audioLines } = await import('../src/game/menu.ts');
    const { g, p } = newGame();
    const holds: boolean[] = [];
    g.sound.setHeld = (_reason, held) => void holds.push(held);
    const line = audioLines(g).find((l) => l.label.startsWith('Sound FX level'))!;
    p.keys.push(Pad.B);
    await line.act?.();
    expect(holds).toEqual([]);
  });

  it('leaves the level as it was when the dial is backed out of', async () => {
    const { g, p } = newGame();
    g.options.input = 'controller';
    let step = 0;
    p.next = () => {
      const m = g.menuShown!;
      if (m.title === 'Sound FX level') return step++ < 3 ? K.Down : Pad.B;
      const want = m.labels.findIndex((l) => (m.title === 'Paused' ? l === 'Audio' : l.startsWith('Sound FX level')));
      if (step === 0 && m.at !== want) return K.Down;
      return step === 0 ? Pad.A : Pad.B;
    };
    await pauseMenu(g);
    expect(g.options.effectsLevel).toBe(8);
  });
});

describe('the scanlines', () => {
  it('are each UX’s own: off in Modern, on in PC (1988) until turned off', async () => {
    const { DEFAULTS } = await import('../src/game/settings.ts');
    expect([DEFAULTS.scanlines, DEFAULTS.pcScanlines]).toEqual([false, true]);
    const { appearanceLines } = await import('../src/game/menu.ts');
    const { g } = newGame();
    const line = () => appearanceLines(g).find((l) => l.label.startsWith('Scanlines'))!;
    expect(line().label).toBe('Scanlines: Off');
    g.options.tileSet = 'original';
    expect(line().label).toBe('Scanlines: On');
    await line().act?.();
    expect([g.options.scanlines, g.options.pcScanlines]).toEqual([false, false]);
    g.options.tileSet = 'standard';
    await line().act?.();
    expect([g.options.scanlines, g.options.pcScanlines]).toEqual([true, false]);
  });

  it('keep what a player already in the PC (1988) look saw, from when one setting served both', async () => {
    const { loadOptions, SETTINGS_KEY } = await import('../src/game/settings.ts');
    const store = new Map<string, string>();
    const was = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => store.get(k) ?? null }, configurable: true });
    try {
      store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original', scanlines: false }));
      expect(loadOptions().pcScanlines).toBe(false);
      store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'original', scanlines: true }));
      expect(loadOptions().pcScanlines).toBe(true);
      store.set(SETTINGS_KEY, JSON.stringify({ tileSet: 'standard', scanlines: false }));
      expect(loadOptions().pcScanlines).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { value: was, configurable: true });
    }
  });
});
