/**
 * u4Import.ts
 *
 * An Ultima IV Avatar brought into Ultima V (Manage Saves' Import Ultima IV Save; issue #107), as 1988's "transfer a
 * character from Ultima IV" did - but nothing of their strength or experience. What comes over is who they are: their
 * name, how they are addressed, their look and their companions' looks, the mantras they learnt, the shrines they
 * reached, and the game's settings they played by. The character is then made as any new one is (intro.ts
 * createCharacter), each question already answered as it was in Ultima IV, the gypsy's too, for the player to keep or
 * change. The file is the Ultima IV port's own export (its docs/u4-to-u5-transfer.md).
 */

import { GAME_ID } from '../brand.ts';
import { companionLookFromSave, validAppearance, type Appearance } from './appearance.ts';
import type { Game } from './game.ts';
import { looksOffered, normaliseOptions, takeLook, type Options, type TileSet } from './settings.ts';
import { fromBase64 } from './saveCodec.ts';

/** The newest version of Ultima IV's save format this build reads (its U4_SAVE_VERSION). */
export const U4_SAVE_VERSION = 1;

/** One of the gypsy's questions as asked: the two virtues drawn (0 Honesty .. 7 Humility), and the one chosen. */
export interface Asked {
  a: number;
  b: number;
  won: number;
}

/** The gypsy's seven questions to put to the Avatar, each with its answer chosen, and how often each virtue won. */
export interface GypsyPlan {
  asked: Asked[];
  picks: number[];
  /** Where the answers came from: the questions as asked, the count of each virtue's wins alone, or the class alone. */
  from: 'asked' | 'starts' | 'class';
}

/** An Ultima IV Avatar, as Ultima V takes them in. */
export interface U4Avatar {
  /** Their name, cut to Ultima V's eight letters. */
  name: string;
  /** 0x0b Sir, 0x0c Lady (the two games keep it alike). */
  gender: number;
  appearance: Appearance;
  /** Companions' looks, by name (all eight of Ultima IV's are Ultima V's too). */
  companions: Map<string, Appearance>;
  /** The virtues (0-7) whose mantras they learnt. */
  mantras: number[];
  /** The virtues (0-7) whose shrines they reached. */
  shrines: number[];
  /** The game's own settings they played by (none in a save from before 2026-12-07). */
  settings: Partial<Options> | null;
  gypsy: GypsyPlan;
}

/**
 * The settings that are the game's, not the device's: Ultima IV's GAME_SETTINGS that Ultima V has too (its Ranged
 * fights are its own). Input, volume and the like stay this device's, as an older export may carry them.
 */
const GAME_SETTINGS = [
  'tileSet',
  'rules',
  'autoAim',
  'quickFights',
  'autoCombat',
  'tiles',
  'font',
  'dialog',
  'scanlines',
  'pcScanlines',
  'shader',
  'statusLetters',
  'smoothMotion',
  'dungeonMap',
  'dungeonView',
  'soundChoice',
  'effectsChoice',
] as const;

/** Ultima IV's virtues' mantras, as its words.known keeps them, Honesty's first: the same eight as Ultima V's. */
const MANTRAS = ['ahm', 'mu', 'ra', 'beh', 'cah', 'summ', 'om', 'lum'];

type Random = (lo: number, hi: number) => number;

function shuffle<T>(list: T[], random: Random): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = random(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const isVirtue = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 8;

/** How often each virtue won in `asked`. */
export function picksOf(asked: readonly Asked[]): number[] {
  const picks = Array<number>(8).fill(0);
  for (const q of asked) picks[q.won]++;
  return picks;
}

/**
 * Whether `asked` is a reading as the gypsy gives one: four questions between all eight virtues, two between those
 * four's winners, and the last between those two's.
 */
export function wholeReading(asked: unknown): asked is Asked[] {
  if (!Array.isArray(asked) || asked.length !== 7) return false;
  for (const q of asked as unknown[]) {
    const { a, b, won } = (q ?? {}) as Partial<Asked>;
    if (!isVirtue(a) || !isVirtue(b) || a === b || (won !== a && won !== b)) return false;
  }
  const rounds: [number, number][] = [
    [0, 4],
    [4, 6],
    [6, 7],
  ];
  let standing = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
  for (const [from, to] of rounds) {
    const drawn = (asked as Asked[]).slice(from, to).flatMap((q) => [q.a, q.b]);
    if (new Set(drawn).size !== drawn.length || drawn.length !== standing.size) return false;
    if (drawn.some((v) => !standing.has(v))) return false;
    standing = new Set((asked as Asked[]).slice(from, to).map((q) => q.won));
  }
  return true;
}

/** A pair's question as Ultima V draws it: either order, the lower virtue always answer A. */
const pair = (a: number, b: number, won: number, random: Random): Asked => (random(0, 1) ? { a, b, won } : { a: b, b: a, won });

/**
 * A reading that gives each virtue the wins in `picks` (an older export kept only those, Ultima IV's karma.starts): a
 * gypsy's reading always wins one virtue 3, one 2, two 1 and four none, and such a count has readings that give it -
 * one is drawn. Null where `picks` is no such count.
 */
export function readingFor(picks: readonly number[], random: Random): Asked[] | null {
  if (picks.length !== 8 || [...picks].sort().join() !== '0,0,0,0,1,1,2,3') return null;
  const of = (n: number): number[] =>
    shuffle(
      [0, 1, 2, 3, 4, 5, 6, 7].filter((v) => picks[v] === n),
      random,
    );
  const [first] = of(3);
  const [second] = of(2);
  const ones = of(1);
  const none = of(0);
  const opening = shuffle([first, second, ...ones], random).map((v, i) => pair(v, none[i], v, random));
  const middle = shuffle(
    [
      [first, ones[0]],
      [second, ones[1]],
    ],
    random,
  ).map(([w, l]) => pair(w, l, w, random));
  return [...opening, ...middle, pair(first, second, first, random)];
}

/**
 * A reading for the oldest exports, which kept only the class: its virtue wins each question it is in, the lower virtue
 * every other (Ultima V's answer A), the pairs drawn at random as the gypsy draws them.
 */
export function readingForClass(virtue: number, random: Random): Asked[] {
  const asked: Asked[] = [];
  let standing = [0, 1, 2, 3, 4, 5, 6, 7];
  while (standing.length > 1) {
    const drawn = shuffle(standing, random);
    standing = [];
    for (let i = 0; i < drawn.length; i += 2) {
      const [a, b] = [drawn[i], drawn[i + 1]];
      const won = a === virtue || b === virtue ? virtue : Math.min(a, b);
      asked.push({ a, b, won });
      standing.push(won);
    }
  }
  return asked;
}

/**
 * The answer to put first in a question the reading has left (the player answered differently, and the pairs no longer
 * follow it): the virtue the reading had winning more, the lower on a tie.
 */
export function preferred(picks: readonly number[], a: number, b: number): number {
  if (picks[a] !== picks[b]) return picks[a] > picks[b] ? a : b;
  return Math.min(a, b);
}

/** The gypsy's answers the export gives: its questions as asked, else each virtue's count of wins, else the class. */
export function gypsyPlan(file: Record<string, unknown>, cls: number, random: Random): GypsyPlan {
  const asked = (file.gypsy as { asked?: unknown } | undefined)?.asked;
  if (wholeReading(asked)) {
    const plain = asked.map(({ a, b, won }) => ({ a, b, won }));
    return { asked: plain, picks: picksOf(plain), from: 'asked' };
  }
  const starts = (file.karma as { starts?: unknown } | undefined)?.starts;
  if (Array.isArray(starts) && starts.every((n) => typeof n === 'number')) {
    const picks = starts.map((n) => n / 2.5);
    const reading = picks.every(Number.isInteger) ? readingFor(picks, random) : null;
    if (reading) return { asked: reading, picks: picksOf(reading), from: 'starts' };
  }
  const reading = readingForClass(isVirtue(cls) ? cls : 0, random);
  return { asked: reading, picks: picksOf(reading), from: 'class' };
}

/** The game's settings out of an export's, Ultima V's words for them, or null where it has none. */
export function gameSettings(sent: unknown): Partial<Options> | null {
  if (typeof sent !== 'object' || sent === null) return null;
  const from = sent as Record<string, unknown>;
  const kept: Record<string, unknown> = {};
  for (const key of GAME_SETTINGS) if (from[key] !== undefined) kept[key] = from[key];
  const out = normaliseOptions(kept) as Record<string, unknown>;
  // A value of the right key but the wrong kind (a damaged file): left to this device's.
  for (const key of ['autoAim', 'quickFights', 'scanlines', 'pcScanlines', 'statusLetters', 'smoothMotion'])
    if (out[key] !== undefined && typeof out[key] !== 'boolean') delete out[key];
  const choices: Record<string, readonly string[]> = {
    tileSet: ['standard', 'original'],
    dungeonMap: ['off', 'small', 'full'],
    dungeonView: ['mini', 'full'],
  };
  for (const [key, among] of Object.entries(choices)) if (out[key] !== undefined && !among.includes(out[key] as string)) delete out[key];
  // A look Ultima V has not (Ultima IV's Upgrade VGA): the interface's first, and that look's own shader with it.
  const offered = looksOffered((out.tileSet as TileSet | undefined) ?? 'standard');
  if (out.tiles !== undefined && !offered.includes(out.tiles as Options['tiles'])) takeLook(out as unknown as Options, offered[0]);
  return out;
}

/** The name in Ultima IV's PARTY.SAV (0x1C, up to 16 letters, NUL-ended), cut to Ultima V's eight. */
function nameIn(save: Uint8Array): string {
  let s = '';
  for (let i = 0x1c; i < 0x2c && save[i]; i++) s += save[i] >= 0x20 && save[i] < 0x7f ? String.fromCharCode(save[i]) : '';
  return s.trim().slice(0, 8).trimEnd();
}

/**
 * An Ultima IV export's text read as the Avatar Ultima V takes in. Throws an Error whose message says plainly why it
 * will not do (for "That will not do: ...").
 */
export function readU4Export(text: string, random: Random): U4Avatar {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error('it is not a saved game');
  }
  if (typeof file !== 'object' || file === null) throw new Error('it is not a saved game');
  const f = file as Record<string, unknown>;
  if (f.game === GAME_ID) throw new Error('it is an Ultima V game: Import saved game takes it');
  if (f.game !== 'ultima4') throw new Error('it is not an Ultima IV saved game');
  if (typeof f.version !== 'number' || f.version > U4_SAVE_VERSION)
    throw new Error('it is from a newer Ultima IV than this game knows: update Ultima V');
  let save: Uint8Array;
  try {
    save = fromBase64(typeof f.save === 'string' ? f.save : '');
  } catch {
    throw new Error('its Avatar cannot be read');
  }
  if (save.length < 0x2e) throw new Error('its Avatar cannot be read');
  const companions = new Map<string, Appearance>();
  if (typeof f.companions === 'object' && f.companions !== null)
    for (const [who, look] of Object.entries(f.companions)) companions.set(who, companionLookFromSave(look));
  const known = new Set(
    ((f.words as { known?: unknown } | undefined)?.known as unknown[] | undefined)?.filter((w) => typeof w === 'string') ?? [],
  );
  const shrines = (f.journal as { shrines?: unknown } | undefined)?.shrines;
  return {
    name: nameIn(save),
    gender: save[0x2c] === 0x0c ? 0x0c : 0x0b,
    appearance: validAppearance(f.appearance),
    companions,
    mantras: MANTRAS.flatMap((m, v) => (known.has(m) ? [v] : [])),
    shrines: Array.isArray(shrines) ? [...new Set(shrines.filter(isVirtue))].sort() : [],
    settings: gameSettings(f.settings),
    gypsy: gypsyPlan(f, save[0x2d], random),
  };
}

/**
 * What the Avatar learnt in Ultima IV, into the new game: the mantras known (Ultima V's own words for them), and each
 * shrine reached seen on the map and named - but Spirituality's, which has no square in Britannia (Ultima V finds it
 * when the Avatar kneels there).
 */
export function applyU4Learning(g: Game, avatar: U4Avatar): void {
  const mantras = g.data.table(0x1f5e, 8);
  for (const v of avatar.mantras) g.words.add(mantras[v].trim().toLowerCase());
  const xs = g.data.bytes(0x1f6e, 8);
  const ys = g.data.bytes(0x1f76, 8);
  for (const v of avatar.shrines) {
    if ((xs[v] | ys[v]) === 0) continue;
    g.fog.mark(false, xs[v], ys[v]);
    g.fog.named.add(`shrine:${v}`);
  }
}
