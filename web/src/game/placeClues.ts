/**
 * placeClues.ts
 *
 * The clues each settlement holds, for the journal's Places (the port's, after the ultima3 port's Towns): every line
 * its townsfolk can say that bears on the quest - by the words the journal notes a clue by (CLUES) - read from the
 * player's own TLK files, and which of them the party has heard. A clue is heard when its line is spoken
 * (talk.ts speak), kept in Fog.named as "clue:<its id>", which goes with the save; a game saved before these were
 * kept counts a clue heard where the journal kept its words.
 */

import type { Game, Note } from './game.ts';

/** What makes a thing said worth noting: the journal's clues (journal.ts noteConversation), and a place's. */
export const CLUES = [
  'MANTRA',
  'WORD OF POWER',
  'WORDS OF POWER',
  'SHARD',
  'SHADOWLORD',
  'CODEX',
  'CROWN',
  'SCEPTRE',
  'AMULET',
  'SANDALWOOD',
  'DOOM',
  'UNDERWORLD',
  'LORD BRITISH',
  'RESISTANCE',
  'PASSWORD',
  'MOONSTONE',
  'FLAME',
  'GLASS SWORD',
  'GRAPPLE',
  'SHRINE',
  // The harpsichord: the tune's phrase, given as notes, as the composer teaches it.
  'HARPSICHORD',
  'PHRASE',
];

/**
 * The Shadowlords' names, from the player's files, upper case: a clue too, and under the Shadowlords' topic, where they
 * are said without the word Shadowlord ("I once served the mighty Astaroth").
 */
export const lordNames = (g: Game): string[] =>
  g.data
    .table(0x444a, 3)
    .map((n) => n.trim().toUpperCase())
    .filter(Boolean);

const NPC_FILES = ['TOWNE.NPC', 'DWELLING.NPC', 'CASTLE.NPC', 'KEEP.NPC'];
const TALK_FILES = ['TOWNE.TLK', 'DWELLING.TLK', 'CASTLE.TLK', 'KEEP.TLK'];

/** A clue a place holds: its id ("<file>:<talk>@<where its line starts in the script>"), who says it, and its words. */
export interface PlaceClue {
  id: string;
  who: string;
  text: string;
  /** Where its line lies in the script: from its start to its end. */
  start: number;
  end: number;
  /**
   * The same clue said again in other words by the same townsman - Jaana's "I have worked here for the Resistance"
   * and "I have been working here..." (#82) - counted once: heard where either is.
   */
  same?: PlaceClue[];
}

/** Each clue's words, for telling one said twice (sameClues). */
const wordSet = (t: string): Set<string> => new Set(t.toUpperCase().match(/[A-Z']+/g) ?? []);

/**
 * A place's clues with any said twice by the same townsman in nearly the same words (three in four of their words
 * shared - only Jaana's two in the game, the next nearest under half) folded into the first (PlaceClue.same).
 */
function sameClues(clues: PlaceClue[]): PlaceClue[] {
  const out: PlaceClue[] = [];
  for (const c of clues) {
    const a = wordSet(c.text);
    const first = out.find((o) => {
      if (o.who !== c.who) return false;
      const b = wordSet(o.text);
      const shared = [...a].filter((w) => b.has(w)).length;
      return shared / new Set([...a, ...b]).size >= 0.75;
    });
    if (first) (first.same ??= []).push(c);
    else out.push(c);
  }
  return out;
}

/**
 * A script's strings: where each starts and ends, whether the player hears it said, and whether it is a question's own
 * text - which asks, but may instead tell, a question gone to only to say it (Gruman's "Then 'tis thine!").
 */
function scriptStrings(script: Uint8Array): { start: number; end: number; spoken: boolean; asks: boolean; other: boolean }[] {
  const out: { start: number; end: number; question: boolean }[] = [];
  let start = 0;
  let question = false;
  for (let i = 0; i < script.length; i++) {
    const b = script[i];
    if (b === 0x90) {
      // A labelled question begins: what came before it ends here, and the question's own string after its label.
      if (i > start) out.push({ start, end: i, question });
      i++;
      start = i + 1;
      question = true;
    } else if (b === 0) {
      out.push({ start, end: i, question });
      start = i + 1;
      question = false;
    }
  }
  if (start < script.length) out.push({ start, end: script.length, question });
  // As words.ts scriptSpeech reckons them: the name and description unspoken as lines; the greeting, job and farewell
  // said; then keyword and answer in turn (the answers said) to the first question; each question its question, its
  // reply to any other answer, then answer and reply in turn. Of a question only the replies to its answers count: the
  // question itself asks, and the reply to any other answer is "I know not that Mantra!".
  const first = out.findIndex((s) => s.question);
  const firstQ = first < 0 ? out.length : first;
  const spoken = out.map((_, i) => (i >= 2 && i <= 4) || (i > 4 && i < firstQ && (i - 5) % 2 === 1));
  let q = -1;
  const asks = out.map(() => false);
  for (let i = firstQ; i < out.length; i++) {
    if (out[i].question) q = i;
    const k = i - q;
    spoken[i] = k >= 3 && k % 2 === 1;
    asks[i] = k === 0;
  }
  // The reply to any other answer: said, when the answer is none of the question's own.
  const other = asks.map((_, i) => i > 0 && asks[i - 1]);
  return out.map((s, i) => ({ start: s.start, end: s.end, spoken: spoken[i], asks: asks[i], other: other[i] }));
}

/** A string of a script as the player reads it: dictionary words and letters, the codes' places a space. */
function stringText(bytes: Uint8Array, compressed: readonly string[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0xfe || b === 0x85 || b === 0x86 || b === 0x8c) i++;
    else if (b > 0 && b < 0x81) out += ` ${compressed[b - 1] ?? ''} `;
    else if (b >= 0xa0) out += String.fromCharCode(b & 0x7f);
    else out += ' ';
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** The script of talk number `talk` in a TLK file, to where the next begins. */
function scriptOf(tlk: Uint8Array, talk: number): Uint8Array | null {
  const count = tlk[0] | (tlk[1] << 8);
  for (let e = 0; e < count; e++) {
    const at = 2 + e * 4;
    if ((tlk[at] | (tlk[at + 1] << 8)) !== talk) continue;
    const from = tlk[at + 2] | (tlk[at + 3] << 8);
    let to = tlk.length;
    for (let i = 0; i < count; i++) {
      const o = tlk[4 + i * 4] | (tlk[5 + i * 4] << 8);
      if (o > from && o < to) to = o;
    }
    return tlk.subarray(from, Math.min(to, from + 0x400));
  }
  return null;
}

/**
 * The secrets a thing said tells outright (#67): the mantras (by virtue, 0-7) and the Words of Power (by dungeon, 0-7)
 * it names - as the game writes them, in capitals ("SUMM is the chant that thou dost seek!"), or backwards, as Goeth
 * of Jhelom says everything ("remember AIPONI htod I"). A word in capitals only: Goeth's "Ah," is no mantra.
 */
export function secretsIn(g: Game, text: string): { mantras: number[]; words: number[] } {
  const said = new Set<string>();
  for (const w of text.match(/[A-Za-z]+/g) ?? []) if (w === w.toUpperCase()) said.add(w).add([...w].reverse().join(''));
  const of = (table: string[]): number[] => table.flatMap((t, i) => (said.has(t.trim().toUpperCase()) ? [i] : []));
  return { mantras: of(g.data.table(0x1f5e, 8)), words: of(g.data.table(0x4502, 8)) };
}

/** Whether a thing said tells a secret outright (secretsIn). */
const tellsSecret = (g: Game, text: string): boolean => {
  const { mantras, words } = secretsIn(g, text);
  return mantras.length + words.length > 0;
};

/**
 * Whether upper-case words said name `word` (upper case) whole, or its plural: "Doom" and "shards", not "doomed"
 * (Mariah's "Then we are doomed.").
 */
export const namesWord = (u: string, word: string): boolean => new RegExp(`(^|[^A-Z])${word.replace(/[^A-Z' ]/g, '')}S?([^A-Z]|$)`).test(u);

/**
 * Whether words said are a clue (CLUES, a Shadowlord's name, or a secret told outright: secretsIn) - not the realm's
 * money, "gold crowns", for a crown.
 */
export function isClue(g: Game, text: string): boolean {
  const u = text.toUpperCase().replace(/\bGOLD CROWNS?\b/g, '');
  return [...CLUES, ...lordNames(g)].some((c) => namesWord(u, c)) || tellsSecret(g, text);
}

/** Every settlement's clues, by its map id (1-32). Read once and kept. */
export function placeClues(g: Game): Map<number, PlaceClue[]> {
  let found = cache.get(g.data);
  if (found) return found;
  found = new Map();
  const compressed = g.data.table(0x24ea, 0x80);
  for (let id = 1; id <= 32; id++) {
    const file = (id - 1) >> 3;
    const npc = g.data.files.get(NPC_FILES[file]);
    const tlk = g.data.files.get(TALK_FILES[file]);
    const clues: PlaceClue[] = [];
    if (!npc?.length || !tlk?.length) {
      found.set(id, clues);
      continue;
    }
    const base = ((id - 1) & 7) * 0x240;
    const talks = new Set<number>();
    for (let i = 0; i < 32; i++) {
      const talk = npc[base + 0x220 + i];
      if (talk === 0 || talks.has(talk)) continue;
      talks.add(talk);
      const script = scriptOf(tlk, talk);
      if (!script) continue;
      const strings = scriptStrings(script);
      // Their name as talk.ts scriptName reads it: its letters, to the first thing that is not one.
      const named = stringText(script.subarray(strings[0]?.start ?? 0, strings[0]?.end ?? 0), compressed);
      const who = /^[A-Za-z][A-Za-z' ]*[A-Za-z]/.exec(named)?.[0] ?? named;
      for (const s of strings) {
        if (!s.spoken && !s.asks && !s.other) continue;
        const text = stringText(script.subarray(s.start, s.end), compressed);
        // A question's own text a clue only where it tells, not asks: "Dost thou seek the Mantra?" is none, but a question
        // gone to only to say something is (#67): Gruman's mantra, Chamfort's password, Lady Tessa's Amulet.
        // The reply to any other answer likewise where it tells (Ava's of the Shard of Falsehood), not where it only
        // denies ("I know not that Mantra!").
        const tells = s.spoken || (s.asks ? !/\?["']?\s*$/.test(text) : !/\bknow not\b/i.test(text));
        if (text && isClue(g, text) && tells) clues.push({ id: `${file}:${talk}@${s.start}`, who, text, start: s.start, end: s.end });
      }
    }
    found.set(id, sameClues(clues));
  }
  cache.set(g.data, found);
  return found;
}
const cache = new WeakMap<Game['data'], Map<number, PlaceClue[]>>();

/**
 * The clues of a conversation's lines spoken (talk.ts): `labels` its file and talk number ("0:20:"), `spokeAt` where in
 * its script each line spoken began. Each clue among them kept heard (Fog.named).
 */
export function heardLines(g: Game, labels: string, spokeAt: Iterable<number>): void {
  const [file, talk] = labels.split(':').map(Number);
  const mine = (placeClues(g).get(g.s.mapId) ?? []).filter((c) => c.id.startsWith(`${file}:${talk}@`));
  // A line spoken from anywhere within its string (an alternative's second half is spoken from its middle).
  for (const at of spokeAt)
    for (const c of mine) if ([c, ...(c.same ?? [])].some((d) => at >= d.start && at <= d.end)) g.fog.named.add(`clue:${c.id}`);
}

/**
 * A game saved before secrets were clues (#67), loaded: each clue that tells a secret the party knows counted heard,
 * once - it was told then, and not kept. Not after: the word is learnt from what the party types too (at a shrine,
 * a dungeon's mouth, to anyone), which tells no clue (ultima5Saves.ts restore, a save without `objects`).
 */
export function secretsHeardBefore(g: Game): void {
  const told = [...g.data.table(0x1f5e, 8), ...g.data.table(0x4502, 8)].filter((w) => g.words.knows(w.trim()));
  if (!told.length) return;
  for (const clues of placeClues(g).values())
    for (const c of clues) {
      const { mantras, words } = secretsIn(g, c.text);
      const said = [...mantras.map((v) => g.data.table(0x1f5e, 8)[v]), ...words.map((d) => g.data.table(0x4502, 8)[d])];
      if (said.some((w) => told.includes(w))) g.fog.named.add(`clue:${c.id}`);
    }
}

/**
 * Whether everyone of place `id` who says a clue is gone from it - joined the party or slain (talk.ts join, town.ts
 * setNpcKilled: the place's bit for them) - so it can never be heard there now.
 */
export function speakerGone(g: Game, id: number, clue: PlaceClue): boolean {
  const npc = g.data.files.get(NPC_FILES[(id - 1) >> 3]);
  if (!npc?.length) return false;
  const talk = Number(/^\d+:(\d+)@/.exec(clue.id)?.[1]);
  const base = ((id - 1) & 7) * 0x240;
  const says = [...Array(32).keys()].filter((i) => npc[base + 0x220 + i] === talk);
  return says.length > 0 && says.every((i) => (g.s.npcKilled[(id - 1) * 4 + (i >> 3)] & (1 << (i & 7))) !== 0);
}

/** Letters only, upper case: words compared whatever the spacing and the codes between them. */
const letters = (text: string): string => text.toUpperCase().replace(/[^A-Z]/g, '');

/**
 * Whether a place's clue has been heard: kept as heard, or - a game from before they were kept - its words in a clue
 * the journal noted there (its longest run of words between the script's codes).
 */
export function clueHeard(g: Game, clue: PlaceClue, notes: Note[]): boolean {
  // (Its twin's id too: a game that kept Jaana's two lines apart, #82.)
  if ([clue, ...(clue.same ?? [])].some((c) => g.fog.named.has(`clue:${c.id}`))) return true;
  // Its words from its longest paragraph: the journal keeps each paragraph a note of its own, so words run over the
  // break between two are in none.
  const run = letters(clue.text.split(/"\s*"/).reduce((a, b) => (letters(b).length > letters(a).length ? b : a)));
  if (run.length < 12) return false;
  const probe = run.slice(0, 24);
  return notes.some((n) => letters(n.text).includes(probe));
}
