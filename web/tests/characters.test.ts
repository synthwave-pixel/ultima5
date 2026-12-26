import type { UpdateOffer } from '../src/ui/updates.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { steamStore, useStore } from '../src/game/keyStore.ts';
import { characterIds, chooseCharacter, CHARACTERS_KEY, charKey, MAX_CHARACTERS, newCharacter } from '../src/game/characters.ts';
import { Relocate } from '../src/game/cheats.ts';
import type { Game } from '../src/game/game.ts';
import { Intro } from '../src/game/intro.ts';
import { K, Pad } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { Save } from '../src/game/save.ts';
import { loadOptions, saveOptions, SETTINGS_KEY, type Options } from '../src/game/settings.ts';
import {
  characters,
  currentCharacter,
  deleteCharacter,
  AUTOSAVES,
  localSave,
  MANUAL_SAVES,
  SAVE_KEY,
  SAVES_KEY,
  saveKeys,
  packSave,
  unpackSave,
} from '../src/game/storage.ts';
import { avatarName, restore, serialize, type SaveData } from '../src/game/ultima5Saves.ts';
import { fromBase64 } from '../src/game/saveCodec.ts';
import { readLocations, TOWN_SIZE } from '../src/data/maps.ts';
import { placeKey } from '../src/game/fog.ts';
import { Vocabulary } from '../src/game/words.ts';
import { analyse } from '../tools/talk/analysis.ts';
import { exportGame, exportText, importGame, mendImport, type Transfer } from '../src/game/transfer.ts';
import { newGame } from './helpers.ts';

/**
 * Several characters on one machine (characters.ts, storage.ts): each with their own saves and settings, chosen at
 * the title, deleted there, carried out and in one at a time, and the saves from before them split among their
 * Avatars.
 */

/** The browser's local storage, in memory: `room` characters of it, and a `fault` to throw on a write. */
const store = new Map<string, string>();
let room = Infinity;
let fault: ((key: string) => void) | null = null;
beforeEach(() => {
  store.clear();
  room = Infinity;
  fault = null;
  chooseCharacter(null);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      fault?.(k);
      let used = k.length + v.length;
      for (const [key, value] of store) if (key !== k) used += key.length + value.length;
      if (used > room) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      store.set(k, v);
    },
    removeItem: (k: string) => void store.delete(k),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
});
afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
  vi.useRealTimers();
});

/** A game in play out in Britannia, its Avatar named `name`, with `gold`. */
function game(name: string, gold = 100): Game {
  const { g } = newGame();
  journeyOnward(g);
  g.s.mapId = 0;
  g.s.members[0].name = name;
  g.s.gold = gold;
  return g;
}

/** A character made and saved: `name`, with saves of each of `golds` in turn. Their id. */
function make(name: string, ...golds: number[]): string {
  const id = newCharacter();
  chooseCharacter(id);
  const g = game(name, golds[0]);
  for (const gold of golds) {
    g.s.gold = gold;
    expect(localSave.write(g)).toBe(true);
  }
  return id;
}

const goldOf = (d: SaveData | null | undefined): number => new Save(fromBase64(d!.save)).gold;
const names = (): string[] => characters().map((c) => avatarName(c.data));

describe('characters', () => {
  it('keep their own saves: one character’s play never pushes another’s out', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    const iolo = make('Iolo', 1, 2, 3);
    vi.setSystemTime(new Date(2026, 9, 3, 11));
    const dupre = make('Dupre', ...Array.from({ length: 15 }, (_, i) => 100 + i));
    chooseCharacter(iolo);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([3, 2, 1]);
    chooseCharacter(dupre);
    expect(localSave.all<SaveData>()).toHaveLength(MANUAL_SAVES); // saved by hand, each
    expect(goldOf(localSave.read<SaveData>())).toBe(114);
    expect(names()).toEqual(['Dupre', 'Iolo']); // the newest last save first
  });

  it('keep eight saves made by hand and four autosaves, each kind its own, newest first', () => {
    const g = game('Iolo');
    for (let gold = 1; gold <= 10; gold++) {
      g.s.gold = gold;
      expect(localSave.write(g)).toBe(true);
    }
    for (let gold = 101; gold <= 106; gold++) {
      g.s.gold = gold;
      expect(localSave.write(g, true)).toBe(true);
    }
    const all = localSave.all<SaveData>();
    expect(all.map((k) => goldOf(k.data))).toEqual([106, 105, 104, 103, 10, 9, 8, 7, 6, 5, 4, 3]);
    expect(all.map((k) => !!k.auto)).toEqual([true, true, true, true, ...Array<boolean>(8).fill(false)]);
    expect(MANUAL_SAVES + AUTOSAVES).toBe(12);
  });

  it('never let an autosave push out a save made by hand, nor a save made by hand an autosave', () => {
    const g = game('Iolo');
    for (let gold = 1; gold <= 3; gold++) {
      g.s.gold = gold;
      localSave.write(g, true);
    }
    for (let gold = 11; gold <= 30; gold++) {
      g.s.gold = gold;
      localSave.write(g);
    }
    for (let gold = 101; gold <= 120; gold++) {
      g.s.gold = gold;
      localSave.write(g, true);
    }
    const golds = localSave.all<SaveData>().map((k) => goldOf(k.data));
    expect(golds).toEqual([120, 119, 118, 117, 30, 29, 28, 27, 26, 25, 24, 23]);
    // The last saved by hand, then: the autosaves before it still kept.
    g.s.gold = 999;
    localSave.write(g);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([999, 120, 119, 118, 117, 30, 29, 28, 27, 26, 25, 24]);
  });

  it('are the latest when none is chosen, and none at all on a fresh machine', () => {
    expect(currentCharacter()).toBeNull();
    expect(localSave.read<SaveData>()).toBeNull();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    make('Iolo', 1);
    vi.setSystemTime(new Date(2026, 9, 3, 12));
    const dupre = make('Dupre', 2);
    vi.setSystemTime(new Date(2026, 9, 3, 14));
    make('Iolo', 3); // another of the same name: a character of their own
    chooseCharacter(null);
    expect(currentCharacter()).not.toBe(dupre);
    expect(goldOf(localSave.read<SaveData>())).toBe(3);
    expect(characters()).toHaveLength(3);
  });

  it('make one of their own for a game saved with none chosen', () => {
    const g = game('Shamino');
    expect(localSave.write(g)).toBe(true);
    expect(characterIds()).toHaveLength(1);
    expect(names()).toEqual(['Shamino']);
  });

  it('give up the oldest earlier save of anyone’s for room, never a last save', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    const iolo = make('Iolo', 1, 2, 3); // the oldest earlier saves: 1, 2
    vi.setSystemTime(new Date(2026, 9, 3, 11));
    const dupre = make('Dupre', 10, 11, 12);
    const used = [...store].reduce((n, [k, v]) => n + k.length + v.length, 0);
    room = used + 100; // no room for another save without letting one go
    const evicted = localSave.evicted;
    vi.setSystemTime(new Date(2026, 9, 3, 12));
    const g = game('Dupre', 13);
    expect(localSave.write(g)).toBe(true);
    expect(localSave.evicted).toBeGreaterThan(evicted);
    chooseCharacter(iolo);
    const left = localSave.all<SaveData>().map((k) => goldOf(k.data));
    expect(left[0]).toBe(3); // Iolo's last save stands
    expect(left).not.toContain(1); // the oldest of all went first
    chooseCharacter(dupre);
    expect(goldOf(localSave.read<SaveData>())).toBe(13);
  });

  it('are deleted with all their saves and settings; the last one’s settings stay the machine’s', () => {
    const iolo = make('Iolo', 1, 2);
    saveOptions({ ...loadOptions(), musicLevel: 0 });
    const dupre = make('Dupre', 3);
    saveOptions({ ...loadOptions(), musicLevel: 6, scanlines: true });
    deleteCharacter(iolo);
    expect([...store.keys()].filter((k) => k.includes(iolo))).toEqual([]);
    expect(names()).toEqual(['Dupre']);
    expect(store.has(SETTINGS_KEY)).toBe(false);
    deleteCharacter(dupre);
    expect(characters()).toEqual([]);
    expect(currentCharacter()).toBeNull();
    expect(loadOptions().scanlines).toBe(true); // the machine's now: as they were
  });
});

describe('settings', () => {
  it('are each character’s own, the machine’s standing in for one with none yet', () => {
    store.set(SETTINGS_KEY, JSON.stringify({ music: false }));
    const iolo = make('Iolo', 1);
    expect(loadOptions().musicLevel).toBe(0); // none of Iolo's own yet: the machine's
    saveOptions({ ...loadOptions(), musicLevel: 6, tileSet: 'original' });
    const dupre = make('Dupre', 2);
    saveOptions({ ...loadOptions(), tileSet: 'standard' });
    chooseCharacter(iolo);
    expect(loadOptions()).toMatchObject({ musicLevel: 6, tileSet: 'original' });
    chooseCharacter(dupre);
    expect(loadOptions().tileSet).toBe('standard');
    expect(JSON.parse(store.get(SETTINGS_KEY)!)).toEqual({ music: false }); // the machine's untouched
    expect(store.has(charKey(iolo, 'settings'))).toBe(true);
  });
});

describe('the saves from before characters', () => {
  /** The old keys: the last save and the earlier ones, as the version before characters kept them. */
  function before(...saves: [string, number, number][]): string[] {
    const texts = saves.map(([name, gold, at]) => {
      vi.setSystemTime(at);
      return JSON.stringify(serialize(game(name, gold)));
    });
    store.set(SAVE_KEY, texts[0]);
    const keys = texts.slice(1).map((t, i) => {
      store.set(`${SAVE_KEY}.${i + 1}`, t);
      return `${SAVE_KEY}.${i + 1}`;
    });
    store.set(SAVES_KEY, JSON.stringify({ next: keys.length + 1, keys }));
    return texts;
  }

  it('are split among their Avatars, the last save’s first, each with the settings then in use', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    store.set(SETTINGS_KEY, JSON.stringify({ music: false }));
    before(['Iolo', 5, 5000], ['Iolo', 4, 4000], ['Dupre', 3, 3000], ['Iolo', 2, 2000], ['Dupre', 1, 1000]);
    const all = characters();
    expect(all.map((c) => avatarName(c.data))).toEqual(['Iolo', 'Dupre']);
    chooseCharacter(all[0].id);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([5, 4, 2]);
    expect(loadOptions().musicLevel).toBe(0);
    chooseCharacter(all[1].id);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([3, 1]);
    // The old keys gone.
    expect([...store.keys()].filter((k) => k === SAVES_KEY || k.startsWith(SAVE_KEY))).toEqual([]);
  });

  it('are left as they were where the moving fails part way, and moved the next time', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const texts = before(['Iolo', 5, 5000], ['Dupre', 3, 3000]);
    let writes = 0;
    fault = (k) => {
      if (k.startsWith('ultima5.char.') && ++writes === 4) throw new DOMException('denied', 'SecurityError');
    };
    expect(characters()).toEqual([]);
    expect(store.get(SAVE_KEY)).toBe(texts[0]);
    expect([...store.keys()].filter((k) => k.startsWith('ultima5.char.') || k === CHARACTERS_KEY)).toEqual([]);
    fault = null;
    expect(names()).toEqual(['Iolo', 'Dupre']);
  });

  it('keep the newest eight of one Avatar’s ten, the two oldest let go', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    before(...Array.from({ length: 10 }, (_, i): [string, number, number] => ['Iolo', 10 - i, (10 - i) * 1000]));
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([10, 9, 8, 7, 6, 5, 4, 3]);
    expect([...store.keys()].filter((k) => k.startsWith(SAVE_KEY))).toEqual([]);
  });

  it('leave nothing to do on a machine with none', () => {
    expect(characters()).toEqual([]);
    expect(store.has(CHARACTERS_KEY)).toBe(false);
  });
});

describe('a character taken up from the title', () => {
  it('knows nothing of another’s maps or words', () => {
    const iolo = game('Iolo');
    iolo.words.learn(iolo, 'MANTRA');
    const dupre = game('Dupre');
    const { g } = newGame();
    restore(g, serialize(iolo), true);
    expect(g.words.size).toBeGreaterThan(0);
    restore(g, serialize(dupre), true);
    expect(g.words.size).toBe(dupre.words.size);
  });
});

/** The title, with `keys` pressed after its scenes are passed over. */
async function atTitle(...keys: number[]) {
  return atTitleWith(() => undefined, ...keys);
}

/** The title as atTitle, `setup` given its game first (the page's hooks, say). */
async function atTitleWith(setup: (g: Game) => void, ...keys: number[]) {
  const made = newGame();
  setup(made.g);
  made.p.keys.push(K.Escape, K.Escape, K.Escape, ...keys);
  const intro = new Intro(made.g);
  const done = await intro.run().then(
    () => true,
    (e: Error) => {
      if (e.message !== 'script ran out of keys') throw e;
      return false;
    },
  );
  const lines = (intro.menuScreen as unknown as { menuKeys(): string }).menuKeys();
  return { ...made, done, lines };
}

/** Three characters, saved an hour apart: Iolo, then Dupre, then Jaana, the latest; none chosen. */
function three(): void {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 3, 10));
  make('Iolo', 1);
  vi.setSystemTime(new Date(2026, 9, 3, 11));
  make('Dupre', 2);
  vi.setSystemTime(new Date(2026, 9, 3, 12));
  make('Jaana', 3);
  chooseCharacter(null);
  vi.useRealTimers(); // the title's ticks go by the clock
}

describe('Journey Onward', () => {
  it('takes the one character straight in', async () => {
    make('Iolo', 7);
    const { g, done } = await atTitle(Pad.A);
    expect(done).toBe(true);
    expect(g.s.gold).toBe(7);
  });

  it('asks whose journey where there are more, the newest last save first, and takes up the one chosen', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    make('Iolo', 7);
    vi.setSystemTime(new Date(2026, 9, 3, 11));
    make('Dupre', 8);
    chooseCharacter(null);
    vi.useRealTimers(); // the title's ticks go by the clock
    const asked = await atTitle(Pad.A);
    expect(asked.g.menuShown?.title).toBe('Whose journey?');
    expect(asked.g.menuShown?.labels[0]).toMatch(/^Dupre, level \d+$/);
    // The second character's line: three down.
    const { g, done } = await atTitle(Pad.A, K.Down, Pad.A);
    expect(done).toBe(true);
    expect(g.s.gold).toBe(7);
    expect(avatarName(localSave.read<SaveData>()!)).toBe('Iolo'); // the one in play now
  });

  it('deletes a character there, asked twice, and goes back to the title once one is left', async () => {
    make('Iolo', 7);
    make('Dupre', 8);
    chooseCharacter(null);
    // Delete a character... (the list's last line), the first in its list, Yes; then, one left, straight in.
    const { done } = await atTitle(Pad.A, K.Up, Pad.A, Pad.A, K.Down, Pad.A, Pad.A);
    expect(names()).toHaveLength(1);
    expect(done).toBe(true);
  });
});

describe('Create New Character', () => {
  it('adds one beside those kept, with the settings in use, asking nothing first', async () => {
    const iolo = make('Iolo', 7);
    // (The PC (1988) look: no Appearance screen to pass.)
    saveOptions({ ...loadOptions(), scanlines: true, tileSet: 'original', input: 'controller' });
    chooseCharacter(null);
    const { g, p } = newGame();
    currentCharacter(); // as the page starts: the latest's settings in use (main.ts)
    g.options = loadOptions();
    const intro = new Intro(g) as unknown as { createCharacter(): Promise<boolean> };
    p.keys.push(K.Down, Pad.A, K.Left, Pad.A, Pad.A, K.Enter, ...Array<number>(7).fill(0x41), K.Enter);
    expect(await intro.createCharacter()).toBe(true);
    expect(characters()).toHaveLength(2);
    const made = currentCharacter()!;
    expect(made).not.toBe(iolo);
    expect(loadOptions().scanlines).toBe(true);
    chooseCharacter(iolo);
    expect(goldOf(localSave.read<SaveData>())).toBe(7); // Iolo's game as it was
  });
});

describe('export and import', () => {
  const page = (over: Partial<Transfer>): Transfer => ({
    copy: async () => undefined,
    paste: async () => '',
    open: async () => '',
    ...over,
  });

  it('carry a character’s settings with their game', () => {
    const iolo = make('Iolo', 7);
    saveOptions({ ...loadOptions(), scanlines: true });
    const { g } = newGame();
    const text = exportText(g, iolo)!;
    expect((JSON.parse(text) as { settings: { scanlines: boolean } }).settings.scanlines).toBe(true);
  });

  it('add an imported game as a character with its settings, or put it in a namesake’s place', async () => {
    make('Iolo', 7);
    const file = JSON.stringify({ ...serialize(game('Dupre', 9)), settings: { scanlines: true } });
    const added = newGame();
    added.g.hooks.transfer = page({ paste: async () => file });
    added.p.keys.push(Pad.A, K.Up, Pad.A); // the clipboard; Add Dupre
    expect(await importGame(added.g)).toBe(true);
    expect(names().sort()).toEqual(['Dupre', 'Iolo']);
    expect(loadOptions().scanlines).toBe(true);
    // Iolo again: replace the one kept.
    const again = JSON.stringify(serialize(game('Iolo', 11)));
    const replaced = newGame();
    replaced.g.hooks.transfer = page({ paste: async () => again });
    replaced.p.keys.push(Pad.A, K.Up, K.Up, Pad.A); // the clipboard; Replace Iolo's game
    expect(await importGame(replaced.g)).toBe(true);
    expect(characters()).toHaveLength(2);
    expect(goldOf(characters<SaveData>().find((c) => avatarName(c.data) === 'Iolo')!.data)).toBe(11);
    expect(saveKeys()).not.toBeNull();
  });
});

describe('the picker’s edges', () => {
  it('goes back to the title on B, nothing changed', async () => {
    three();
    const { g, done } = await atTitle(Pad.A, Pad.B, Pad.A); // whose; back; whose again (and the keys run out)
    expect(done).toBe(false);
    expect(g.menuShown?.title).toBe('Whose journey?');
    expect(names()).toEqual(['Jaana', 'Dupre', 'Iolo']);
  });

  it('deletes nobody on No', async () => {
    three();
    const { g } = await atTitle(Pad.A, K.Up, Pad.A, Pad.A, Pad.A); // Delete a character...; Jaana; No
    expect(names()).toHaveLength(3);
    expect(g.menuShown?.title).toBe('Whose journey?'); // the list again
  });

  it('stays up with two left of three, the one deleted gone from it', async () => {
    three();
    const { g } = await atTitle(Pad.A, K.Up, Pad.A, K.Down, Pad.A, K.Down, Pad.A); // ...; Dupre; Yes
    expect(names()).toEqual(['Jaana', 'Iolo']);
    expect(g.menuShown?.title).toBe('Whose journey?');
    expect(g.menuShown?.labels.join('|')).not.toContain('Dupre');
  });

  it('passes over a character whose first save never came to be', async () => {
    make('Iolo', 7);
    newCharacter(); // made, but its save failed
    chooseCharacter(null);
    expect(names()).toEqual(['Iolo']);
    const { g, done } = await atTitle(Pad.A); // one to take up: straight in
    expect(done).toBe(true);
    expect(g.s.gold).toBe(7);
  });
});

describe('the title’s Manage Saves', () => {
  // (A keyboard read as a controller takes the letters as WASD's or as nothing: the line is reached as the title's
  // last, up from Journey Onward; and each run ends at a menu waiting for keys, or taking up a game.) In Manage Saves
  // the bar starts on Load save (Export saved game with none kept); Delete Character is four lines down.
  it('is a line of the title always, a character kept or none (Import brings in the first)', async () => {
    expect((await atTitle(Pad.A)).lines).toMatch(/SM$/); // none kept (A: Create New Character, to end there)
    make('Iolo', 7);
    chooseCharacter(null);
    expect((await atTitle(Pad.A)).lines).toMatch(/SM$/); // (A: Journey Onward, straight in)
  });

  it('offers Load save, Export, Import, Delete Character and Remove game files; with none kept, Load, Export and Delete grey', async () => {
    const { g } = await atTitle(K.Up, Pad.A);
    expect(g.menuShown?.title).toBe('Manage Saves');
    expect(g.menuShown?.labels).toEqual([
      'Load save',
      'Export saved game',
      'Import saved game',
      'Import Ultima IV Save',
      'Delete Character',
      'Remove game files',
      'Enhanced Edition',
    ]);
    // Nothing kept to load, export or delete. (Import and Remove game files follow the page's hooks, which the test
    // platform has not.)
    const enabled = g.menuShown?.enabled ?? [];
    expect([enabled[0], enabled[1], enabled[4]]).toEqual([false, false, false]);
  });

  /** Iolo saved at 1, 2, 3 gold; Dupre since, at 10, 20 (the newest last save, first of the characters); none chosen. */
  function ioloAndDupre(): string {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    const iolo = make('Iolo', 1, 2, 3);
    vi.setSystemTime(new Date(2026, 9, 3, 11));
    make('Dupre', 10, 20);
    chooseCharacter(null);
    vi.useRealTimers(); // the title's ticks go by the clock
    return iolo;
  }

  it('Load save: whose, then which of their saves, the newest first - and plays it, theirs from then on', async () => {
    const iolo = ioloAndDupre();
    // Manage Saves; Load save (the bar's first); Iolo (Dupre first); the save before the last; taken up.
    const { g, done } = await atTitle(K.Up, Pad.A, Pad.A, K.Down, Pad.A, K.Down, Pad.A);
    expect(done).toBe(true);
    expect(g.s.gold).toBe(2);
    expect(currentCharacter()).toBe(iolo);
  });

  it('Load save lists the characters by their cards, then the chosen one’s saves', async () => {
    ioloAndDupre();
    const whose = await atTitle(K.Up, Pad.A, Pad.A);
    expect(whose.g.menuShown?.title).toBe('Whose save?');
    expect(whose.g.menuShown?.labels.filter((_, i) => i % 3 === 0).map((l) => l.split(',')[0])).toEqual(['Dupre', 'Iolo']);
    const which = await atTitle(K.Up, Pad.A, Pad.A, K.Down, Pad.A);
    expect(which.g.menuShown?.title).toBe('Which save?');
    expect(which.g.menuShown?.labels).toHaveLength(3 * 2); // Iolo's three, each its time and where
  });

  it('Load save marks the autosaves under their times', async () => {
    const id = newCharacter();
    chooseCharacter(id);
    const g = game('Iolo', 1);
    localSave.write(g);
    g.s.gold = 2;
    localSave.write(g, true);
    chooseCharacter(null);
    const { g: title } = await atTitle(K.Up, Pad.A, Pad.A);
    expect(title.menuShown?.title).toBe('Which save?');
    const grey = title.menuShown!.labels.filter((_, i) => i % 2 === 1);
    expect(grey[0]).toMatch(/, autosave$/); // the newest, the autosave
    expect(grey[1]).not.toMatch(/autosave/);
  });

  it('Load save goes back a step on B: to whose, then to Manage Saves', async () => {
    ioloAndDupre();
    expect((await atTitle(K.Up, Pad.A, Pad.A, Pad.A, Pad.B)).g.menuShown?.title).toBe('Whose save?');
    expect((await atTitle(K.Up, Pad.A, Pad.A, Pad.A, Pad.B, Pad.B)).g.menuShown?.title).toBe('Manage Saves');
  });

  it('Load save with one character kept goes straight to their saves', async () => {
    make('Iolo', 1, 2, 3);
    chooseCharacter(null);
    const { g } = await atTitle(K.Up, Pad.A, Pad.A);
    expect(g.menuShown?.title).toBe('Which save?');
    expect(g.menuShown?.labels).toHaveLength(3 * 2);
  });

  it('deletes the only character, after which Journey Onward is grey, the settings as they were', async () => {
    make('Iolo', 7);
    saveOptions({ ...loadOptions(), scanlines: true });
    chooseCharacter(null);
    // Manage Saves; Delete Character; Iolo; Yes; out (B); then up from Create New Character (Journey Onward grey)
    // past Manage Saves to Settings, to end there.
    const { g } = await atTitle(K.Up, Pad.A, K.Down, K.Down, K.Down, Pad.A, Pad.A, K.Down, Pad.A, Pad.B, K.Up, K.Up, Pad.A);
    expect(g.menuShown?.title).toBe('Settings');
    expect(characters()).toEqual([]);
    expect(characterIds()).toEqual([]);
    expect([...store.keys()].filter((k) => k.startsWith('ultima5.char.'))).toEqual([]);
    expect(g.options.scanlines).toBe(true); // the machine's now: as Iolo's were
    expect(loadOptions().scanlines).toBe(true);
  });

  it('goes back to the top, not on to Remove game files, once the last character is deleted', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    // Manage Saves; Delete Character (past Load save and Import Ultima IV Save); Iolo; Yes - then Manage Saves again, waiting.
    const { g } = await atTitleWith(
      (g) => {
        g.hooks.transfer = {} as Transfer;
        g.hooks.uninstall = async () => {};
      },
      K.Up,
      Pad.A,
      K.Down,
      K.Down,
      K.Down,
      K.Down,
      Pad.A,
      Pad.A,
      K.Down,
      Pad.A,
    );
    expect(characters()).toEqual([]);
    expect(g.menuShown?.title).toBe('Manage Saves');
    expect(g.menuShown?.labels[g.menuShown.at]).toBe('Import saved game');
  });

  it('takes up the next one’s settings when the latest is deleted', async () => {
    three();
    chooseCharacter(null);
    currentCharacter(); // Jaana's: the latest
    saveOptions({ ...loadOptions(), musicLevel: 6 });
    chooseCharacter(characters().find((c) => avatarName(c.data) === 'Dupre')!.id);
    saveOptions({ ...loadOptions(), musicLevel: 0 });
    chooseCharacter(null);
    // Manage Saves; Delete Character; Jaana (first); Yes; out; Journey Onward, the picker (to end there).
    const { g } = await atTitle(K.Up, Pad.A, K.Down, K.Down, K.Down, Pad.A, Pad.A, K.Down, Pad.A, Pad.B, Pad.A);
    expect(g.menuShown?.title).toBe('Whose journey?');
    expect(names()).toEqual(['Dupre', 'Iolo']);
    expect(g.options.musicLevel).toBe(0); // Dupre's, the latest now
  });

  it('keeps everyone on B or No', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    // Manage Saves; Delete Character, back; again, Iolo, No; out; then Journey Onward, straight in.
    const { done, p } = await atTitle(K.Up, Pad.A, K.Down, K.Down, K.Down, Pad.A, Pad.B, Pad.A, Pad.A, Pad.A, Pad.B, Pad.A);
    expect(p.log.split('Delete whom?')).toHaveLength(3); // asked whom, both times
    expect(p.log).toContain('Delete Iolo and all');
    expect(names()).toEqual(['Iolo']);
    expect(done).toBe(true);
  });
});

describe('storage’s edges', () => {
  it('fails a save with no earlier one of anyone’s left to let go, every last save kept', () => {
    const iolo = make('Iolo', 1);
    const dupre = make('Dupre', 2);
    room = [...store].reduce((n, [k, v]) => n + k.length + v.length, 0) + 50;
    chooseCharacter(iolo);
    expect(localSave.write(game('Iolo', 3))).toBe(false);
    expect(goldOf(localSave.read<SaveData>())).toBe(1);
    chooseCharacter(dupre);
    expect(goldOf(localSave.read<SaveData>())).toBe(2);
  });

  it('settings changed at the title are the latest character’s, not the machine’s', () => {
    make('Iolo', 1);
    chooseCharacter(null);
    currentCharacter();
    saveOptions({ ...loadOptions(), scanlines: true });
    expect(store.has(SETTINGS_KEY)).toBe(false);
    expect(loadOptions().scanlines).toBe(true);
  });
});

describe('the saves from before characters, at their edges', () => {
  it('pass over a save that will not read, and an index naming one that is gone - and let them all go after', () => {
    const good = JSON.stringify(serialize(game('Iolo', 5)));
    store.set(SAVE_KEY, '{"game":"ultima5","version":1,"save":"AAA'); // cut short
    store.set(`${SAVE_KEY}.1`, good);
    store.set(SAVES_KEY, JSON.stringify({ next: 3, keys: [`${SAVE_KEY}.2`, `${SAVE_KEY}.1`] })); // .2 is gone
    expect(names()).toEqual(['Iolo']);
    expect([...store.keys()].filter((k) => k === SAVES_KEY || k.startsWith(SAVE_KEY))).toEqual([]);
  });

  it('wait for room where there is too little to move them, nothing lost', () => {
    const text = JSON.stringify(serialize(game('Iolo', 5)));
    store.set(SAVE_KEY, text);
    room = [...store].reduce((n, [k, v]) => n + k.length + v.length, 0) + 100;
    expect(characters()).toEqual([]);
    expect(store.get(SAVE_KEY)).toBe(text);
    expect([...store.keys()].filter((k) => k.startsWith('ultima5.char.'))).toEqual([]);
    room = Infinity;
    expect(names()).toEqual(['Iolo']);
  });
});

describe('export and import, at their edges', () => {
  const page = (over: Partial<Transfer>): Transfer & { copied: string[] } => {
    const copied: string[] = [];
    return { copied, copy: async (t) => void copied.push(t), paste: async () => '', open: async () => '', ...over };
  };

  it('ask whose game at the title where there are more, B exporting nothing', async () => {
    three();
    const chosen = newGame();
    const clip = page({});
    chosen.g.hooks.transfer = clip;
    chosen.p.keys.push(K.Down, Pad.A, Pad.A, Pad.A); // Dupre; to the clipboard; (the message read)
    await exportGame(chosen.g);
    expect(chosen.p.log).toContain('Export whose game?');
    expect(avatarName(JSON.parse(clip.copied[0]) as SaveData)).toBe('Dupre');
    const none = newGame();
    const nothing = page({});
    none.g.hooks.transfer = nothing;
    none.p.keys.push(Pad.B);
    await exportGame(none.g);
    expect(nothing.copied).toEqual([]);
  });

  it('let go of a character an import could not store, the one before chosen again', async () => {
    const iolo = make('Iolo', 7);
    room = [...store].reduce((n, [k, v]) => n + k.length + v.length, 0) + 400; // the list and settings, not a save
    const file = JSON.stringify(serialize(game('Dupre', 9)));
    const { g, p } = newGame();
    g.hooks.transfer = page({ paste: async () => file });
    p.keys.push(Pad.A, K.Up, Pad.A, Pad.A); // the clipboard; Add Dupre; (the message read)
    expect(await importGame(g)).toBe(false);
    expect(characterIds()).toEqual([iolo]);
    expect(currentCharacter()).toBe(iolo);
    expect(names()).toEqual(['Iolo']);
  });
});

describe('the most characters kept', () => {
  /** MAX_CHARACTERS characters, Avatars 'C1'... ; none chosen. */
  function full(): void {
    for (let i = 1; i <= MAX_CHARACTERS; i++) make(`C${i}`, i);
    chooseCharacter(null);
    vi.useRealTimers();
  }

  it('is eight', () => {
    expect(MAX_CHARACTERS).toBe(8);
  });

  it('makes Create New Character offer a deletion instead, and Back makes nothing', async () => {
    full();
    // Create New Character; Back; then Journey Onward, the picker (to end there).
    const { g, p } = await atTitle(K.Down, Pad.A, K.Down, Pad.A, Pad.A);
    expect(p.log.replace(/\s+/g, ' ')).toContain('8 characters are kept, all there is room for. Delete one');
    expect(characters()).toHaveLength(MAX_CHARACTERS);
    expect(g.menuShown?.title).toBe('Whose journey?');
  });

  it('lets one be deleted from there, which makes room', async () => {
    full();
    // Create New Character; Delete a character...; the first; Yes; then Journey Onward, the picker.
    await atTitle(K.Down, Pad.A, Pad.A, Pad.A, K.Down, Pad.A, Pad.A);
    expect(characters()).toHaveLength(MAX_CHARACTERS - 1);
  });

  it('refuses an import of a new name, but lets a namesake’s game be replaced (Keep both not offered)', async () => {
    full();
    const page = (text: string): Transfer => ({ copy: async () => undefined, paste: async () => text, open: async () => '' });
    const stranger = newGame();
    stranger.g.hooks.transfer = page(JSON.stringify(serialize(game('Dupre', 9))));
    stranger.p.keys.push(Pad.A, Pad.A); // the clipboard; (the message read)
    expect(await importGame(stranger.g)).toBe(false);
    expect(stranger.p.log.replace(/\s+/g, ' ')).toContain('all there is room for');
    expect(characters()).toHaveLength(MAX_CHARACTERS);
    const namesake = newGame();
    namesake.g.hooks.transfer = page(JSON.stringify(serialize(game('C3', 99))));
    const seen: string[][] = [];
    namesake.p.next = () => {
      if (namesake.g.menuShown?.title === 'Import?') seen.push(namesake.g.menuShown.labels);
      return seen.length ? (namesake.g.menuShown?.at === 0 ? Pad.A : K.Up) : Pad.A;
    };
    expect(await importGame(namesake.g)).toBe(true);
    expect(seen[0]).toEqual(["Replace C3's game", 'Cancel']);
    expect(characters()).toHaveLength(MAX_CHARACTERS);
    expect(goldOf(characters<SaveData>().find((c) => avatarName(c.data) === 'C3')!.data)).toBe(99);
  });

  it('does not hold back the saves from before characters, however many Avatars they were', () => {
    const texts = Array.from({ length: 10 }, (_, i) => JSON.stringify(serialize(game(`Old${i}`, i))));
    store.set(SAVE_KEY, texts[0]);
    const keys = texts.slice(1).map((t, i) => (store.set(`${SAVE_KEY}.${i + 1}`, t), `${SAVE_KEY}.${i + 1}`));
    store.set(SAVES_KEY, JSON.stringify({ next: 10, keys }));
    expect(characters()).toHaveLength(10);
  });
});

describe('a character list that fails', () => {
  it('damaged, loses nobody: every character is found by their saves', () => {
    make('Iolo', 1);
    make('Dupre', 2);
    store.set(CHARACTERS_KEY, '{"version":1,"ids":[tr'); // cut short
    chooseCharacter(null);
    expect(names().sort()).toEqual(['Dupre', 'Iolo']);
  });

  it('gone, loses nobody either', () => {
    make('Iolo', 1);
    store.delete(CHARACTERS_KEY);
    chooseCharacter(null);
    expect(names()).toEqual(['Iolo']);
  });

  it('not written as a character is made, still keeps their first save as theirs - never in the latest’s place', () => {
    const iolo = make('Iolo', 7);
    fault = (k) => {
      if (k === CHARACTERS_KEY) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    };
    const id = newCharacter();
    chooseCharacter(id);
    expect(localSave.write(game('Dupre', 9))).toBe(true);
    fault = null;
    chooseCharacter(iolo);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([7]); // Iolo's untouched
    chooseCharacter(null);
    expect(names().sort()).toEqual(['Dupre', 'Iolo']); // and Dupre found by their save
  });
});

describe('going back to a save, with several characters', () => {
  /** Iolo saved at 1, 2, 3 gold; Dupre since, at 10, 20; Iolo in play, lying dead. */
  async function wipedIolo() {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    const iolo = make('Iolo', 1, 2, 3);
    vi.setSystemTime(new Date(2026, 9, 3, 11));
    make('Dupre', 10, 20);
    vi.useRealTimers();
    chooseCharacter(iolo);
    const { g, p } = newGame();
    restore(g, localSave.read<SaveData>()!, true);
    g.inPlay = true;
    g.s.gold = 9999;
    for (const m of g.s.members.slice(0, g.s.partySize)) m.hp = 0;
    const { death } = await import('../src/game/story.ts');
    return { g, p, death };
  }

  it('All is lost’s last save is the one in play’s - not the newest of anyone’s', async () => {
    const { g, p, death } = await wipedIolo();
    p.next = () => Pad.A;
    await expect(death(g)).rejects.toBeInstanceOf(Relocate);
    expect(g.s.gold).toBe(3);
    expect(g.s.members[0].name).toBe('Iolo');
  });

  it('All is lost’s earlier saves are theirs alone', async () => {
    const { g, p, death } = await wipedIolo();
    let list: string[] = [];
    const script = [Pad.A, K.Down, Pad.A, K.Down, Pad.A]; // the party perished, read; the earlier saves; the second (1 gold), past the grey line
    p.next = () => {
      if (g.menuShown?.title === 'Earlier saves') list = g.menuShown.labels;
      return script.shift() ?? Pad.A;
    };
    await expect(death(g)).rejects.toBeInstanceOf(Relocate);
    expect(list).toHaveLength(4); // two earlier saves, two lines each: Dupre's are not there
    expect(g.s.gold).toBe(1);
  });

  it('the Pause menu’s Manage Saves, Load a save, lists the one in play’s saves alone, and takes one up', async () => {
    const { g, p } = await wipedIolo();
    for (const m of g.s.members.slice(0, g.s.partySize)) m.hp = 100;
    g.s.mapId = 0;
    let listed: string[] = [];
    p.next = () => {
      const m = g.menuShown;
      if (!m) return Pad.A;
      // Manage Saves (the Ultima IV port's layout), then its Load a save.
      if (m.title === 'Paused') return m.labels[m.at] === 'Manage Saves' ? Pad.A : K.Down;
      if (m.title === 'Manage Saves') return m.labels[m.at] === 'Load a save' ? Pad.A : K.Down;
      if (m.title === 'Load a save') {
        listed = m.labels;
        return m.at === 4 ? Pad.A : K.Down; // the oldest
      }
      return m.labels[m.at] === 'Yes' ? Pad.A : K.Down;
    };
    const { pauseMenu } = await import('../src/game/menu.ts');
    await expect(pauseMenu(g)).rejects.toBeInstanceOf(Relocate);
    expect(listed).toHaveLength(6); // Iolo's three
    expect(g.s.gold).toBe(1);
  });

  it('a save made in play goes to the one in play, though another saved since', () => {
    const iolo = make('Iolo', 1);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 60_000);
    const dupre = make('Dupre', 10);
    chooseCharacter(iolo);
    expect(localSave.write(game('Iolo', 2))).toBe(true);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([2, 1]);
    chooseCharacter(dupre);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([10]);
  });
});

describe('saves kept packed', () => {
  /**
   * A heavy game, as a long one leaves it: every map walked with the ragged edges sight leaves, the game's whole
   * vocabulary heard and every keyword answered, and two hundred clues in the journal, in the game's own words.
   */
  function heavy(name: string): Game {
    const g = game(name);
    let seed = 7;
    const rnd = (): number => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const real = [...analyse(g).learnable.keys()];
    const pick = (): string => real[Math.floor(rnd() * real.length)];
    g.words = Vocabulary.decode({
      known: real,
      heard: Array.from({ length: 1900 }, () => `${Math.floor(rnd() * 64)}.${Math.floor(rnd() * 32)}.${Math.floor(rnd() * 20)}`),
      labels: real.slice(0, 1300).map((w) => [w.slice(0, 4).toUpperCase(), w]),
    });
    g.notes = Array.from({ length: 200 }, () => ({
      who: pick(),
      where: pick(),
      text: Array.from({ length: 16 }, pick).join(' '),
      date: '4-5-139',
    }));
    const blobs = Array.from({ length: 400 }, () => [rnd() * 256, rnd() * 256, 4 + rnd() * 14]);
    for (const map of [g.fog.brit, g.fog.under])
      for (let i = 0; i < map.length; i++) {
        const [x, y] = [i % 256, i >> 8];
        map[i] = blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 < r * r) && rnd() < 0.9 ? 1 : 0;
      }
    for (const [i, l] of readLocations(g.data.ovl).entries())
      for (const level of l.levels ?? [0])
        g.fog.places.set(
          placeKey(i + 1, level),
          new Uint8Array(TOWN_SIZE * TOWN_SIZE).map(() => (rnd() < 0.85 ? 1 : 0)),
        );
    return g;
  }

  it('give back the very text they were made from, any letters at all', () => {
    const g = game('Iolo');
    g.notes = [{ who: 'Ültima', where: 'Brïtannia', text: 'é – 🜂 ✦', date: '1-1-139' }];
    const text = JSON.stringify(serialize(g));
    expect(packSave(text).startsWith('z1:')).toBe(true);
    expect(/^[\x20-\x7e]+$/.test(packSave(text))).toBe(true); // ASCII alone: kept as it is everywhere
    expect(unpackSave(packSave(text))).toBe(text);
    expect(unpackSave(text)).toBe(text); // a save kept as text before, as it is
  });

  it('keep a heavy save in well under half its text, though this one is made hard to pack', () => {
    // (Its journal is words drawn at random, its keywords heard and its maps' edges noise: a real game's pack tighter.)
    const text = JSON.stringify(serialize(heavy('Iolo')));
    expect(text.length).toBeGreaterThan(100_000);
    expect(packSave(text).length).toBeLessThan(text.length / 2);
  });

  // (Ninety-six heavy saves written: some seconds.)
  it(
    'let eight heavy characters keep all eight saves made by hand in a browser’s five million characters, autosaves going first',
    { timeout: 60_000 },
    () => {
      const id = (): string => {
        const made = newCharacter();
        chooseCharacter(made);
        return made;
      };
      room = 5_000_000;
      const evicted = localSave.evicted;
      for (let c = 1; c <= MAX_CHARACTERS; c++) {
        id();
        const g = heavy(`C${c}`);
        for (let n = 0; n < MANUAL_SAVES + AUTOSAVES; n++) {
          g.s.gold = n;
          expect(localSave.write(g, n >= MANUAL_SAVES)).toBe(true);
        }
      }
      // (This save is made hard to pack, past any game's: where the room runs out, autosaves go first, never one saved
      // by hand.)
      expect(localSave.evicted - evicted).toBeLessThanOrEqual(MAX_CHARACTERS * AUTOSAVES);
      for (const c of characters()) {
        chooseCharacter(c.id);
        expect(localSave.all<SaveData>().filter((k) => !k.auto)).toHaveLength(MANUAL_SAVES);
      }
    },
  );

  it('carry a heavy game out and in again through 7-bit ASCII and a mangling channel, whole', async () => {
    const g = heavy('Iolo');
    g.inPlay = true;
    const text = exportText(g)!;
    expect(/^[\x20-\x7e]*$/.test(text)).toBe(true);
    // Lines broken at 76, quotes curled, a BOM put in front.
    let q = 0;
    const sent =
      '\ufeff' +
      text
        .match(/.{1,76}/g)!
        .join('\r\n')
        .replace(/"/g, () => (q++ % 2 ? '\u201d' : '\u201c'));
    expect(mendImport(sent)).toBe(text);
    const back = newGame();
    back.g.hooks.transfer = { copy: async () => undefined, paste: async () => sent, open: async () => '' };
    back.p.keys.push(Pad.A, K.Up, Pad.A); // the clipboard; Add Iolo
    expect(await importGame(back.g)).toBe(true);
    const { settings: _settings, ...save } = JSON.parse(text) as Record<string, unknown>;
    expect(JSON.parse(unpackSave(store.get(saveKeys()!.last)!))).toEqual(save);
  });

  it('read a damaged packed save as no save, the one before it taken up instead', () => {
    const iolo = make('Iolo', 1, 2);
    chooseCharacter(iolo);
    const key = saveKeys()!.last;
    store.set(key, 'z1:' + store.get(key)!.slice(3, 40)); // cut short
    expect(goldOf(localSave.read<SaveData>())).toBe(1);
    store.set(key, 'z1:not base64 at all!');
    expect(goldOf(localSave.read<SaveData>())).toBe(1);
  });

  it('read saves kept as text before they were packed, and keep them among the earlier ones as they are', () => {
    const iolo = make('Iolo', 1);
    chooseCharacter(iolo);
    const key = saveKeys()!.last;
    const plain = unpackSave(store.get(key)!);
    store.set(key, plain); // as a save kept before packing was
    expect(goldOf(localSave.read<SaveData>())).toBe(1);
    expect(localSave.write(game('Iolo', 2))).toBe(true);
    expect(localSave.all<SaveData>().map((k) => goldOf(k.data))).toEqual([2, 1]);
  });
});

describe('a character’s settings, put to use', () => {
  /** Iolo in the PC (1988) look with scanlines and no music, then Dupre in the Modern look; none chosen. */
  function two(): { iolo: string; dupre: string } {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 3, 10));
    const iolo = make('Iolo', 7);
    saveOptions({ ...loadOptions(), tileSet: 'original', pcScanlines: true, musicLevel: 0, soundChoice: 'upgrade' });
    vi.setSystemTime(new Date(2026, 9, 3, 11));
    const dupre = make('Dupre', 8);
    saveOptions({ ...loadOptions(), tileSet: 'standard', musicLevel: 6, soundChoice: 'classical' });
    chooseCharacter(null);
    vi.useRealTimers();
    return { iolo, dupre };
  }

  it('changes the look, the sound and the music to the character chosen at the title, and plays on in them', async () => {
    two();
    const applied: Options[] = [];
    // Journey Onward; the second line of the list (Iolo).
    const { g, done } = await atTitleWith((game) => (game.hooks.applyOptions = (o) => void applied.push({ ...o })), Pad.A, K.Down, Pad.A);
    expect(done).toBe(true);
    expect(applied.at(-1)).toMatchObject({ tileSet: 'original', pcScanlines: true, musicLevel: 0, soundChoice: 'upgrade' });
    expect(g.options).toMatchObject({ tileSet: 'original', musicLevel: 0 });
    // Changed in play, they are Iolo's: Dupre's untouched.
    saveOptions({ ...g.options, musicLevel: 6 });
    chooseCharacter(characters().find((c) => avatarName(c.data) === 'Dupre')!.id);
    expect(loadOptions()).toMatchObject({ tileSet: 'standard', soundChoice: 'classical' });
  });

  it('puts the latest character’s back when the list is backed out of', async () => {
    two();
    const applied: Options[] = [];
    // Journey Onward; back; Journey Onward again (to end there).
    const { g } = await atTitleWith((game) => (game.hooks.applyOptions = (o) => void applied.push({ ...o })), Pad.A, Pad.B, Pad.A);
    expect(applied.at(-1)).toMatchObject({ tileSet: 'standard', musicLevel: 6 }); // Dupre's, the latest
    expect(g.options.tileSet).toBe('standard');
  });
});

/** A newer version at the title (ui/updates.ts): its box once a version, its menu line, and the menu scrolling. */
describe('an update at the title', () => {
  /** A release out (the Android app's, the Mac's), a character kept and Quit there: nine lines for the box's eight. */
  const offered = (told = false, more: Partial<UpdateOffer> = {}) => {
    const calls = { applied: 0, told: 0 };
    let offer: UpdateOffer | null = { kind: 'release', version: '1.1.44', current: '1.1.43', told, ...more };
    const setup = (g: Game): void => {
      g.hooks.update = {
        offer: () => offer,
        apply: () => void calls.applied++,
        told: () => {
          calls.told++;
          if (offer) offer = { ...offer, told: true };
        },
      };
      g.hooks.quit = () => undefined;
      endWhenDone(g);
    };
    return { calls, setup };
  };
  const screen = (p: { rows: string[][] }): string => p.rows.map((r) => r.join('')).join('\n');
  /** The run ended at the title menu once the keys are gone: its own wait polls for keys, and would go on for ever. */
  const endWhenDone = (g: Game): void => {
    const p = g.p as unknown as { pollKey(): number; flushKeys(): void; keys: number[] };
    const poll = p.pollKey.bind(p);
    p.pollKey = () => {
      if (p.keys.length === 0) throw new Error('script ran out of keys');
      return poll();
    };
    // The keys pressed before the update's box let go, as the page's own are (the opening's Escapes, here).
    p.flushKeys = () => {
      while (p.keys[0] === K.Escape) p.keys.shift();
    };
  };

  it('says what it is in a box of its own, once, the release page opened from it', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { calls, setup } = offered();
    // The box first, its bar on Open release page: taken.
    const { p, g } = await atTitleWith(setup, Pad.A);
    const said = p.log.replace(/\s+/g, ' ');
    expect(said).toContain('Ultima V 1.1.44 is out; this is 1.1.43.');
    expect(calls).toEqual({ applied: 1, told: 1 });
    expect(g.menuShown).toBeNull();
  });

  it('leaves it to the menu on Later, its line Update with the version, the nine lines scrolling in the box', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { calls, setup } = offered();
    // Later; then up from Journey Onward to the last line, Quit, the menu scrolled to its foot.
    const { p, lines } = await atTitleWith(setup, K.Down, Pad.A, K.Up);
    expect(calls).toEqual({ applied: 0, told: 1 });
    expect(lines).toBe('JCUARSM!Q');
    const shown = screen(p);
    expect(shown).toContain('Update (1.1.44)');
    expect(shown).toContain('Quit');
    expect(shown).not.toContain('Journey Onward'); // scrolled off the top
    expect(shown).toContain('\u0018'); // more above
  });

  it('shows no box for a version told of already, and opens the page from its line', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { calls, setup } = offered(true);
    // Up twice from Journey Onward: Quit, then Update; chosen.
    const { p } = await atTitleWith(setup, K.Up, K.Up, Pad.A);
    expect(p.log).not.toContain('is out');
    expect(calls).toEqual({ applied: 1, told: 0 });
  });

  it('says a Flatpak update is installed, a restart playing it', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { calls, setup } = offered(false, { kind: 'restart', installed: true });
    const { p } = await atTitleWith(setup, Pad.A);
    // (The log runs a box's wrapped lines together.)
    const said = p.log.replace(/\s+/g, ' ');
    expect(said).toContain('Ultima V 1.1.44 is installed. Restart to');
    expect(said).toContain('it now, or it starts the next time you play.');
    expect(p.log).toContain('Restart now');
    expect(calls).toEqual({ applied: 1, told: 1 });
  });

  it('under Game Mode, takes a Flatpak update up by quitting, to be started again from Steam', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { calls, setup } = offered(false, { kind: 'restart', installed: true, quits: true });
    const { p } = await atTitleWith(setup, Pad.A);
    expect(p.log.replace(/\s+/g, ' ')).toContain('Ultima V 1.1.44 is installed. Quit, and start the game again to play it.');
    expect(p.log).toContain('Quit now');
    expect(calls).toEqual({ applied: 1, told: 1 });
  });

  it('with no page to offer, only says the way to it - its line showing the box again, nothing taken up', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { calls, setup } = offered(false, { page: false });
    // OK; then up twice from Journey Onward to Update, chosen: the box again, OK.
    const { p } = await atTitleWith(setup, Pad.A, K.Up, K.Up, Pad.A, Pad.A);
    const said = p.log.replace(/\s+/g, ' ');
    expect(said.split('Update it in Desktop Mode, from Discover.')).toHaveLength(3);
    expect(p.log).not.toContain('Open release page');
    expect(calls).toEqual({ applied: 0, told: 1 });
  });

  it('under Game Mode, where the Flatpak’s once-only approval could not be asked, says to give it in Desktop Mode', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    const { setup } = offered(false, { page: false, why: 'approve' });
    const { p } = await atTitleWith(setup, Pad.A);
    const said = p.log.replace(/\s+/g, ' ');
    expect(said).toContain('Start the game once in Desktop Mode and choose Update when asked: from then on it updates itself, here too.');
    expect(said).not.toContain('from Discover');
  });

  it('says, at the first start of a newer version, that it was updated - and its notes, on What’s new', async () => {
    make('Iolo', 7);
    chooseCharacter(null);
    let news: { version: string; from: string } | null = { version: '1.1.168', from: '1.1.166' };
    const asked: string[] = [];
    const { p } = await atTitleWith(
      (g) => {
        g.hooks.update = {
          offer: () => null,
          apply: () => undefined,
          told: () => undefined,
          news: () => news,
          newsSeen: () => void (news = null),
          notes: async (v) => (asked.push(v), 'Menus\n\n- The command menu sits low in the view.'),
        };
        g.hooks.quit = () => undefined;
        endWhenDone(g);
      },
      Pad.A, // What's new
      K.Escape, // its notes closed
    );
    const said = p.log.replace(/\s+/g, ' ');
    expect(said).toContain('Updated to Ultima V 1.1.168, from 1.1.166.');
    expect(asked).toEqual(['1.1.168']);
    expect(said).toContain('The command menu sits low');
    expect(news).toBeNull(); // told once
  });

  it('fits the menu unscrolled where there is room, the web’s update line saying no version', async () => {
    const { webUpdates } = await import('../src/ui/updates.ts');
    make('Iolo', 7);
    chooseCharacter(null);
    const { p, lines } = await atTitleWith((g) => {
      g.hooks.update = webUpdates(
        () => true,
        () => undefined,
      );
      endWhenDone(g);
    });
    expect(lines).toBe('JCUARSM!');
    const shown = screen(p);
    expect(shown).toContain('Journey Onward');
    expect(shown).toMatch(/ Update /);
    expect(shown).not.toContain('\u0018');
    expect(p.log).not.toContain('is out'); // the web's: no box
  });
});

describe("saves Steam's folder refuses", () => {
  afterEach(() => useStore());

  it('are reported as not kept, not retried for ever, when nothing can be let go either', () => {
    const files = new Map<string, string>();
    let refuse = false;
    const bridge = {
      set: (k: string, v: string): boolean => !refuse && !!files.set(k, v),
      remove: (k: string): boolean => !refuse && files.delete(k),
    };
    useStore(steamStore({}, bridge));
    const iolo = make('Iolo', 1, 2, 3);
    make('Dupre', 10, 11, 12);
    refuse = true;
    const g = game('Dupre', 13);
    expect(localSave.write(g)).toBe(false);
    chooseCharacter(iolo);
    expect(goldOf(localSave.read<SaveData>())).toBe(3);
  });

  it('let nothing go where a write is refused for any reason but a full disk', () => {
    const files = new Map<string, string>();
    let refuse: string | null = null;
    const bridge = {
      set: (k: string, v: string): true | string => refuse ?? !!files.set(k, v),
      remove: (k: string): boolean => files.delete(k),
    };
    useStore(steamStore({}, bridge));
    make('Iolo', 1, 2, 3);
    make('Dupre', 10, 11, 12);
    const before = new Map(files);
    refuse = 'EPERM'; // a file held open (Windows), a read-only card: removals still go through
    expect(localSave.write(game('Dupre', 13))).toBe(false);
    expect(files).toEqual(before);
  });
});
