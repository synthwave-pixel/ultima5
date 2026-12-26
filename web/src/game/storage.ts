/**
 * storage.ts
 *
 * The saved game as JSON (the ultima3 model): SAVED.GAM's block and the
 * two worlds' actor lists (SAVED.OOL), base64, beside JSON for what the
 * modern engine adds. Kept in the browser's local storage, each
 * character's apart (characters.ts): their last save in its own slot, and
 * those before it each in one of theirs, to go back to (localSave) - eight
 * saved by hand and four autosaves, each kind kept apart so that neither
 * pushes the other out (the owner's, 2026-12-14): twelve saves for each of
 * eight characters.
 *
 * What is each game's own - what a save holds, how it is checked and taken up, who and where it says - is the game's
 * SaveCodec (saveCodec.ts): Ultima V's is ultima5Saves.ts.
 */

import { storageKey } from '../brand.ts';
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { Win } from './frame.ts';
import { SETTINGS_KEY } from './settings.ts';
import { kept } from './keyStore.ts';
import {
  characterIds,
  charKey,
  chooseCharacter,
  chosenCharacter,
  forgetMade,
  freshId,
  haveCharacterList,
  MAX_CHARACTERS,
  newCharacter,
  writeCharacterIds,
} from './characters.ts';
import type { GameCore } from './gameCore.ts';
import { fromBase64, saveCodec, toBase64, type StoredSave } from './saveCodec.ts';

/** Before characters, the one last save, whoever's (migrated to a character's: characters.ts, migrate). */
export const SAVE_KEY = storageKey('save');
/** Before characters, the index of the saves before the last, each kept under SAVE_KEY and a number ("ultima5.save.12"). */
export const SAVES_KEY = storageKey('saves');
/** Before characters, how many saves before the last were kept. */
const OLD_EARLIER = 9;
/** How many saves made by hand a character keeps, the last among them where it is one (the virtues' number). */
export const MANUAL_SAVES = 8;
/** How many autosaves a character keeps, apart from those made by hand, the last among them where it is one. */
export const AUTOSAVES = 4;
/** The most saves before the last ever kept: eleven, twelve in all. */
export const EARLIER = MANUAL_SAVES + AUTOSAVES - 1;

/**
 * The ultima3 port's autosave: the game saves itself at Journey onward
 * and whenever the party enters a place from outside - a towne, castle,
 * keep, hut or dungeon - or comes out of one (the doors within a place
 * save nothing), and says so. What is saved is always the party
 * outside, on the place's square: a town is as it will be found again, a
 * dungeon is never saved from within by itself (Save game and Save and quit
 * keep it there, as 1988's Q did, menu.ts pauseMenu), and the
 * open country between places is left to Quit. Not while the party lies
 * dead, waiting on Lord British. True if it was saved: where it could not
 * be, the log says "Not saved!" in the place of "(saved)".
 */
export function autosave(g: GameCore): boolean {
  // Only where the game says (Ultima V's: outdoors, someone alive: ultima5Saves.ts canAutosave).
  if (!saveCodec().canAutosave(g) || localSave.off) return false;
  const saved = localSave.write(g, true);
  // In the log, whatever window was being drawn in: coming back from "All is lost" to the last save, the screen's
  // was, and the note was printed over the frame's corner.
  const t = g.text;
  const was = t.current;
  t.select(Win.messages);
  g.print(saved ? '(saved)\n' : 'Not saved!\n');
  t.select(was);
  return saved;
}

/** A save kept: the key it is stored under, and the game. */
/** A save kept, and the key it is kept under. `D`: the game's own save (Ultima V's: SaveData), for its callers. */
export interface Kept<D extends StoredSave = StoredSave> {
  key: string;
  data: D;
  /** An autosave (the game's own, as the party came and went), not one saved by hand. */
  auto?: boolean;
}

/**
 * The saves before the last, by key, newest first; `next` numbers the next one kept. `autos`: those of them that are
 * autosaves, and `lastAuto` whether the last is one (an index written before autosaves were kept apart has neither:
 * every save in it saved by hand).
 */
export interface Index {
  next: number;
  keys: string[];
  autos?: string[];
  lastAuto?: boolean;
}

/**
 * The earlier saves `keys` (newest first) that are kept: no more autosaves (`autos`) than AUTOSAVES, nor saves made by
 * hand than MANUAL_SAVES, the last (an autosave where `lastAuto`) counted among its kind. The newest of each kind kept.
 */
export function keptKeys(keys: readonly string[], autos: readonly string[], lastAuto: boolean): string[] {
  let auto = lastAuto ? 1 : 0;
  let manual = lastAuto ? 0 : 1;
  return keys.filter((k) => (autos.includes(k) ? ++auto <= AUTOSAVES : ++manual <= MANUAL_SAVES));
}

/**
 * A save as it is kept: compressed (deflate, then base64 - ASCII, which every browser's storage keeps as it is), behind
 * a mark saying so. A heavy save - every map walked, every word heard, a full journal - is some 150K characters as
 * text and a fifth of that kept, so a character's eight saves crowd no one else's out. Saves kept before, as text, read
 * as they are.
 */
const PACKED = 'z1:';

/** A save's text, as it is to be kept. */
export function packSave(text: string): string {
  return PACKED + toBase64(deflateSync(strToU8(text), { level: 9 }));
}

/** A save as kept, as its text again: unpacked where it was packed (a save kept as text, as it is). Throws if damaged. */
export function unpackSave(kept: string): string {
  return kept.startsWith(PACKED) ? strFromU8(inflateSync(fromBase64(kept.slice(PACKED.length)))) : kept;
}

/** A save as kept, taken up, or null where there is none or it will not do (damaged, cut short). */
/** A kept save's text, unpacked and checked by the game's codec; null where it will not read. */
export function parsed<D extends StoredSave = StoredSave>(text: string | null): D | null {
  if (!text) return null;
  try {
    return saveCodec().parse(unpackSave(text)) as D;
  } catch {
    return null;
  }
}

/** Character `id`'s last save's key; their earlier saves are kept under it and a number ("ultima5.char.k3x9q2.save.12"). */
const lastKey = (id: string): string => charKey(id, 'save');
/** Character `id`'s index of their earlier saves. */
const indexKey = (id: string): string => charKey(id, 'saves');

/** Where character `id`'s saves are kept (the current character's with none named): for the tests, and the copy to Steam. */
export function saveKeys(id = currentCharacter()): { last: string; index: string } | null {
  return id === null ? null : { last: lastKey(id), index: indexKey(id) };
}

/** An index of earlier saves as kept (`text`): only keys under `prefix` (a save's own) are taken, `most` of them. */
export function parseIndex(text: string | null, prefix: string, most = EARLIER): Index {
  try {
    const d = JSON.parse(text ?? '') as Partial<Index>;
    const keys = Array.isArray(d.keys) ? d.keys.filter((k): k is string => typeof k === 'string' && k.startsWith(`${prefix}.`)) : [];
    const kept = keys.slice(0, most);
    const autos = Array.isArray(d.autos) ? d.autos.filter((k): k is string => typeof k === 'string' && kept.includes(k)) : [];
    return { next: typeof d.next === 'number' && d.next > 0 ? d.next : 1, keys: kept, autos, lastAuto: d.lastAuto === true };
  } catch {
    return { next: 1, keys: [] };
  }
}

/** An index of earlier saves, read from `key` (parseIndex). */
function readIndexAt(key: string, prefix: string, most = EARLIER): Index {
  try {
    return parseIndex(kept().getItem(key), prefix, most);
  } catch {
    return { next: 1, keys: [] };
  }
}

const readIndex = (id: string): Index => readIndexAt(indexKey(id), lastKey(id));

function forget(key: string): void {
  try {
    kept().removeItem(key);
  } catch {
    /* nothing to be done */
  }
}

/** Out of room, as the browsers say it (Firefox's older name and code with the rest). */
function full(e: unknown): boolean {
  const { name, code } = (e ?? {}) as { name?: string; code?: number };
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
}

/** When the save under `key` was written; 0 where it will not read (let go first). */
function writtenAt(key: string): number {
  return parsed(kept().getItem(key))?.written ?? 0;
}

/**
 * The oldest of every character's earlier autosaves let go to make room, else of their earlier saves made by hand -
 * never `spare`, nor anyone's last save - and
 * its index written again (but for `writing`, the index about to be written anyway). Character `id`'s index is `ix`,
 * the one in hand, changed in place. False with none left to go, or where the one chosen could not be removed.
 */
function evictOldest(id: string, ix: Index, spare: string | null, writing: string): boolean {
  let oldest: { owner: string; key: string; at: number } | null = null;
  // An autosave first, of anyone's: a save made by hand only where none is left (the owner's, 2026-12-14).
  for (const autosOnly of [true, false]) {
    for (const owner of characterIds()) {
      const own = owner === id ? ix : readIndex(owner);
      const keys = own.keys.filter((k) => k !== spare && (!autosOnly || (own.autos ?? []).includes(k)));
      const key = keys[keys.length - 1]; // newest first: the last is the oldest
      if (key === undefined) continue;
      const at = writtenAt(key);
      if (oldest === null || at < oldest.at) oldest = { owner, key, at };
    }
    if (oldest !== null) break;
  }
  if (oldest === null) return false;
  forget(oldest.key);
  // A removal the storage refused (a read-only disk) made no room: not counted, or the same save would be tried forever.
  try {
    if (kept().getItem(oldest.key) !== null) return false;
  } catch {
    return false;
  }
  localSave.evicted++;
  const owned = oldest.owner === id ? ix : readIndex(oldest.owner);
  owned.keys.splice(owned.keys.indexOf(oldest.key), 1);
  owned.autos = (owned.autos ?? []).filter((k) => k !== oldest.key);
  if (indexKey(oldest.owner) !== writing) {
    try {
      kept().setItem(indexKey(oldest.owner), JSON.stringify(owned));
    } catch {
      /* the index is written again with the save, or names a save that is gone - passed over on reading */
    }
  }
  return true;
}

/**
 * `text` stored under `key` and read back the same. Where the storage is full, the oldest of the earlier saves - of
 * any character, character `id`'s index `ix` - goes to make room (never `spare`, the copy of the last save the new
 * one is to replace, nor anyone's last save), and it is tried again, until there are none left to go. Any other
 * failure (no storage here, a private window's) is final: nothing kept is let go for it.
 */
function store(key: string, text: () => string, id: string, ix: Index, spare: string | null = null): boolean {
  for (;;) {
    const want = text();
    try {
      kept().setItem(key, want);
    } catch (e) {
      if (!full(e) || !evictOldest(id, ix, spare, key)) return false;
      continue;
    }
    try {
      return kept().getItem(key) === want;
    } catch {
      return false;
    }
  }
}

/** Every save of character `id`'s that reads, newest first: the last, then those before it. */
export function keptOf(id: string): Kept[] {
  const out: Kept[] = [];
  try {
    const ix = readIndex(id);
    const last = parsed(kept().getItem(lastKey(id)));
    if (last) out.push({ key: lastKey(id), data: last, ...(ix.lastAuto ? { auto: true } : {}) });
    for (const key of ix.keys) {
      const data = parsed(kept().getItem(key));
      if (data) out.push({ key, data, ...(ix.autos?.includes(key) ? { auto: true } : {}) });
    }
  } catch {
    /* no storage here */
  }
  return out;
}

/** Character `id`'s last save; where it will not read, the newest of those before it that will. Null with none. */
function lastOf(id: string): StoredSave | null {
  try {
    const last = parsed(kept().getItem(lastKey(id)));
    if (last) return last;
  } catch {
    return null;
  }
  return keptOf(id)[0]?.data ?? null;
}

/** A character and their last save, which says who and where they are, and when they last saved. */
export interface Character<D extends StoredSave = StoredSave> {
  id: string;
  data: D;
}

/** Every character with a save that reads, the newest last save first. */
export function characters<D extends StoredSave = StoredSave>(): Character<D>[] {
  migrate();
  const out: Character[] = [];
  for (const id of characterIds()) {
    const data = lastOf(id);
    if (data) out.push({ id, data });
  }
  return out.sort((a, b) => b.data.written - a.data.written) as Character<D>[];
}

/** Whether another character may be made or imported: fewer than MAX_CHARACTERS kept. */
export function roomForCharacter(): boolean {
  return characters().length < MAX_CHARACTERS;
}

/** The character in play: the one chosen, or the latest (the newest last save), now chosen; null with none. */
export function currentCharacter(): string | null {
  migrate();
  const id = chosenCharacter();
  if (id !== null) return id;
  const latest = characters()[0]?.id ?? null;
  chooseCharacter(latest);
  return latest;
}

/**
 * Character `id` let go, and all their saves and settings with them. The last character's settings stay as those in
 * use with none (SETTINGS_KEY), so that nothing seen changes.
 */
export function deleteCharacter(id: string): void {
  const rest = characterIds().filter((other) => other !== id);
  try {
    const settings = kept().getItem(charKey(id, 'settings'));
    if (rest.length === 0 && settings !== null) kept().setItem(SETTINGS_KEY, settings);
  } catch {
    /* the defaults will do */
  }
  for (const key of readIndex(id).keys) forget(key);
  forget(indexKey(id));
  forget(lastKey(id));
  forget(charKey(id, 'settings'));
  forget(charKey(id, 'playing'));
  forgetMade(id);
  writeCharacterIds(rest);
  if (chosenCharacter() === null) chooseCharacter(null);
}

/**
 * The saves from before characters (one last save, SAVE_KEY, and nine earlier, SAVES_KEY - whoever's they were) made
 * characters, once: grouped by the Avatar's name, each group's newest its last save and the rest, newest first, its
 * earlier ones, each with a copy of the settings then in use. All is written before the list of characters, and the
 * old saves let go only after it: a migration that fails part way lets go of what it wrote, and is tried again.
 */
function migrate(): void {
  if (haveCharacterList()) return;
  const old: Kept[] = [];
  const oldKeys = [SAVE_KEY, ...readIndexAt(SAVES_KEY, SAVE_KEY, OLD_EARLIER).keys, SAVES_KEY];
  let settings: string | null;
  try {
    const last = parsed(kept().getItem(SAVE_KEY));
    if (last) old.push({ key: SAVE_KEY, data: last });
    for (const key of oldKeys.slice(1, -1)) {
      const data = parsed(kept().getItem(key));
      if (data) old.push({ key, data });
    }
    settings = kept().getItem(SETTINGS_KEY);
  } catch {
    return;
  }
  if (old.length === 0) return;
  const groups = new Map<string, Kept[]>();
  for (const k of old) {
    const name = saveCodec().avatarName(k.data);
    groups.set(name, [...(groups.get(name) ?? []), k]);
  }
  const newest = (saves: Kept[]): number => Math.max(...saves.map((k) => k.data.written));
  const ids: string[] = [];
  const written: string[] = [];
  const put = (key: string, text: string): void => {
    written.push(key);
    kept().setItem(key, text);
    if (kept().getItem(key) !== text) throw new Error('not kept');
  };
  try {
    for (const saves of [...groups.values()].sort((a, b) => newest(b) - newest(a))) {
      saves.sort((a, b) => b.data.written - a.data.written);
      const id = freshId(ids);
      ids.push(id);
      const text = (k: Kept): string => packSave(JSON.stringify(k.data));
      put(lastKey(id), text(saves[0]));
      const keys = saves.slice(1, MANUAL_SAVES).map((k, i) => {
        const key = `${lastKey(id)}.${i + 1}`;
        put(key, text(k));
        return key;
      });
      put(indexKey(id), JSON.stringify({ next: keys.length + 1, keys }));
      if (settings !== null) put(charKey(id, 'settings'), settings);
    }
    if (!writeCharacterIds(ids)) throw new Error('no list');
  } catch {
    for (const key of written) forget(key);
    return;
  }
  // Every old key let go - those that would not read with the rest, so nothing is left behind unseen.
  for (const key of oldKeys) forget(key);
}

export const localSave = {
  /** How many times the game has been written (the tests count them). */
  writes: 0,
  /** How many earlier saves have been let go to make room for a new one (the tests count them). */
  evicted: 0,
  /** Never written: a window opened to look at a place (the tiles page's ?peek), the player's own game left alone. */
  off: false,
  /**
   * The current character's last save; where it will not read (damaged, cut short), the newest of the saves before
   * it that will, so that a bad slot never loses the game. Null with none.
   */
  read<D extends StoredSave = StoredSave>(): D | null {
    const id = currentCharacter();
    return id === null ? null : (lastOf(id) as D | null);
  },
  /**
   * Every save of the current character's that reads, newest first: the last, then those before it (the last passed
   * over where it will not read).
   */
  all<D extends StoredSave = StoredSave>(): Kept<D>[] {
    const id = currentCharacter();
    return id === null ? [] : (keptOf(id) as Kept<D>[]);
  },
  /** The game saved (an autosave where `auto`), as `put` saves it; true once it is read back whole. */
  write(g: GameCore, auto = false): boolean {
    if (this.off) return false;
    this.writes++;
    let text: string;
    try {
      text = JSON.stringify(saveCodec().serialize(g));
    } catch {
      return false;
    }
    return this.put(text, auto);
  },
  /**
   * A save's text made the current character's last save (a new character's, with none) - an autosave where `auto` -
   * and true once it is read back whole. Their last save before it is first copied to a slot of its own among their
   * earlier ones (the oldest of its kind past their number let go: keptKeys), and that copy read back, so that it is
   * never lost to a new one that fails: where the new one cannot be written whole, the last is as it was and the copy
   * goes again. A save of the very game last saved (nothing played since) is not kept twice.
   */
  put(text: string, auto = false): boolean {
    let fresh: StoredSave;
    let packed: string;
    try {
      fresh = saveCodec().parse(text);
      packed = packSave(text);
    } catch {
      return false;
    }
    let id = currentCharacter();
    if (id === null) {
      id = newCharacter();
      chooseCharacter(id);
    }
    const last = lastKey(id);
    try {
      const ix = readIndex(id);
      const lastText = kept().getItem(last);
      const before = parsed(lastText);
      let copy: string | null = null;
      const wasAuto = ix.lastAuto === true;
      if (before && lastText !== null && !saveCodec().same(before, fresh)) {
        const key = `${last}.${ix.next++}`;
        if (!store(key, () => lastText, id, ix) || parsed(kept().getItem(key)) === null) {
          forget(key);
          return false;
        }
        ix.keys.unshift(key);
        if (wasAuto) ix.autos = [key, ...(ix.autos ?? [])];
        copy = key;
      }
      // The new last's kind, and the earlier saves past their kinds' numbers let go once it is written.
      ix.lastAuto = auto;
      const keep = keptKeys(ix.keys, ix.autos ?? [], auto);
      const gone = ix.keys.filter((k) => !keep.includes(k));
      ix.keys = keep;
      ix.autos = (ix.autos ?? []).filter((k) => keep.includes(k));
      if (!store(indexKey(id), () => JSON.stringify(ix), id, ix, copy)) {
        if (copy !== null) forget(copy);
        return false;
      }
      for (const k of gone) forget(k);
      if (store(last, () => packed, id, ix, copy) && parsed(kept().getItem(last)) !== null) return true;
      // Not kept: the last save as it was - written back from its copy, should the failed write have touched it -
      // and then the copy let go, or kept among the earlier ones where the last could not be put back.
      if (copy !== null && lastText !== null) {
        if (kept().getItem(last) !== lastText) {
          try {
            kept().setItem(last, lastText);
          } catch {
            /* the copy stands for it */
          }
        }
        if (kept().getItem(last) === lastText) {
          ix.keys = ix.keys.filter((k) => k !== copy);
          ix.autos = ix.autos?.filter((k) => k !== copy);
          ix.lastAuto = wasAuto;
          store(indexKey(id), () => JSON.stringify(ix), id, ix);
          forget(copy);
        }
      }
      return false;
    } catch {
      return false;
    }
  },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * When a save was made, by the player's own clock: "Oct 1, 4:35 PM" (and its year, where not this one's: "Oct 1
 * 2025, 4:35 PM"). Spelled out here rather than by the browser, whose "PM" may come after a space the game's
 * letters do not have.
 */
export function savedWhen(written: number, now = Date.now(), inProse = false): string {
  const d = new Date(written);
  const year = d.getFullYear() === new Date(now).getFullYear() ? '' : ` ${d.getFullYear()}`;
  const h = d.getHours();
  // In a sentence, wrapped (menu.ts wrap), the time is kept whole: "8:31 AM" never left at a line's end as "8:31".
  const time = `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}${inProse ? '\u00a0' : ' '}${h < 12 ? 'AM' : 'PM'}`;
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${year}, ${time}`;
}

/**
 * A list of saves to go back to, each on two lines: when it was made, to be chosen, and where under it in grey (an
 * autosave marked so), newest first. The save chosen, or null for B.
 */
export async function chooseSave(g: GameCore, title: string, saves: Kept[], boxed = false): Promise<Kept | null> {
  const { choose } = await import('./menu.ts');
  const items = saves.flatMap((k) => {
    const where = saveCodec().where(g, k.data);
    const place = where.charAt(0).toUpperCase() + where.slice(1);
    // An autosave said so after its place, or alone where the two would run past the box (menu.ts WIDTH, 21).
    const grey = !k.auto ? place : `${place}, autosave`.length <= 21 ? `${place}, autosave` : 'Autosave';
    return [{ label: savedWhen(k.data.written) }, { label: grey, enabled: false }];
  });
  for (;;) {
    const i = await choose(g, title, items, 0, boxed);
    if (i === -2) continue; // to be drawn anew
    return i < 0 ? null : saves[i >> 1];
  }
}
