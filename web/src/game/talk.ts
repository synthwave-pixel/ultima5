/**
 * talk.ts
 *
 * Conversation (u5d talk.c). Each NPC's script in TOWNE, DWELLING, CASTLE
 * or KEEP.TLK is a run of strings: name, description, greeting, job,
 * farewell, then keyword and answer pairs, then labelled questions. The
 * text is compressed: bytes below 0x81 are words from a dictionary in
 * DATA.OVL (D_24ea), others letters with bit 7 set, and codes 0x81-0x9f
 * are actions: the Avatar's name, pause, join the party, ask the name,
 * karma up and down, call the guards, runes on and off, pay gold, give
 * an item, and labelled questions and their answers.
 */

import { POTION_LONG, scrollEffect } from './magic.ts';
import { drawVitals, updateFrame } from './frame.ts';
import { Game } from './game.ts';
import { heardOfThings, noteConversation } from './journal.ts';
import { getChar, getCharYN, getString, selectDirection } from './input.ts';
import { saysWord } from './cmds.ts';
import { actor, actorTileAt } from './actors.ts';
import { scheduleSlot } from './npc.ts';
import { T } from './tiles.ts';
import { callGuards, npcOfActor, removeNpc, setNpcKilled, begone } from './town.ts';
import { tileAt } from './world.ts';
import { merchant } from './shops.ts';
import { RUNE_INK, runeKind, runesRead } from './runeWords.ts';
import { scriptSpeech } from './words.ts';
import { heardPlaces } from './placeNames.ts';
import { heardLines } from './placeClues.ts';
import { freedKey } from './items.ts';
import * as modern from './modernKarma.ts';
import * as speech from './speech.ts';
import { addAmmo, isAmmo, spendOne } from './ammo.ts';

const inc = (v: number, n: number, max: number): number => (v + n < max ? v + n : max);
const dec = (v: number, n: number): number => (v > n ? v - n : 0);

/** The conversation's state, kept between conversations as the original's globals were. */
export class TalkState {
  /** The line of the say menu last chosen (its mark in the record of what has been heard), or null if typed. */
  chosen: number | string | null = null;
  /** The label of the line last chosen from the talk's menus (Say, Answer), as the menu showed it; null if typed. */
  echo: string | null = null;
  /** Wrong answers already given to each riddle of this conversation, by the question's label: the menu greys them. */
  tried = new Map<number, Set<string>>();
  /** D_4aee: an action waiting for its argument bytes. */
  pending = 0;
  /** D_4aef: arguments read so far. */
  argCount = 0;
  /** D_4af0: 0xff for letters, 0x7f while runes are on. */
  runeMask = 0xff;
  /** D_4af1, D_bce4: the word being built, up to 16 bytes. */
  word: number[] = [];
  /** D_4af2: answering a question (keywords then say nothing of name or job). */
  responding = 0;
  /** D_4af3: the column the last word ended at. */
  lastX = 0;
  /** D_4af4: the last letter printed. */
  lastChar = 0;
  /** D_4af5: a dictionary word was just printed (a space goes before a letter). */
  afterWord = 0;
  /** D_bce0: the action's arguments. */
  args = [0, 0, 0, 0];
  /** D_bcdc: the NPC talking. */
  npc = 0;
  /** D_bcf4: the current question's label. */
  label = 0;
  /** D_bcf6: which keyword answered. */
  keyword = 0;
  /** D_bcf8: what the player typed. */
  typed = '';
  /** D_b21e, D_bcde: the NPC's script and the reading position in it. */
  script = new Uint8Array(0x400);
  at = 0;
  /**
   * The words of this townsman's own conversation (words.ts scriptSpeech), for the Say list's labels: their own
   * script only, to where the next one in the file begins - the buffer above reads on into it.
   */
  own = new Set<string>();
  /** This conversation's key in keywordLabels.ts: its file and number ("0:1:"), a keyword after it. */
  labels = '';
  /** The keys held before Jeremy's gift of them, for his asking to be paid after it (payGold); null with none given. */
  keysBefore: number | null = null;
  /** Where in the script each line spoken this conversation began: its clues heard, for the journal (placeClues.ts). */
  spokeAt = new Set<number>();
}

/**
 * Jeremy, Yew's chef (TOWNE.TLK 20): "Have five!" - five keys given before he asks 50 gold for them, kept whatever the
 * answer (1988's order). The port's: keys not paid for - he could not be paid, or was refused ("Scoundrel!") - leave
 * no more than five of all held, so a broke prisoner still has the way out of Yew's cell, but asking again and again
 * is no longer a store of keys (issue #4).
 */
const JEREMY = '0:20:';
const UNPAID_KEYS = 5;

/** Jeremy's keys not paid for: no more than UNPAID_KEYS of all held, the gift forgotten (JEREMY). */
function settleKeys(g: Game): void {
  const t = g.talk;
  if (t.keysBefore !== null) g.s.keys = Math.max(t.keysBefore, Math.min(UNPAID_KEYS, g.s.keys));
  t.keysBefore = null;
}

export type Talk = {
  g: Game;
  t: TalkState;
  /** "Your interest?" asked once in the log already, with the Dialog setting's Play (interest): its colon alone after. */
  prompted?: boolean;
  /** The last letter the script spoke (addSpoken): what a quotation mark after it is read by. */
  spoken?: number;
  /** Being asked their name. */
  naming?: boolean;
  /** The townsman described ("You see ..."), their words not yet begun: the first quote they say begins them (speech.ts). */
  describing?: boolean;
};

/**
 * The port's corrections to the scripts as the DOS files have them, each for one NPC (by their name, the script's
 * first word), a run of bytes put in place of another - longer, where something was lost, the rest of the script
 * moved on to make room (fixing-1988.md):
 *
 * - Thrud of Windemere offers "the Jeweled Sword and Shield" for the Resistance's password, and his gifts are items
 *   0x08 (the Jewel Shield) and 0x1c - the Crossbow, where the Jeweled Sword is 0x28: 28 written in decimal for a
 *   number meant in hex. Guides to the game, the Commodore 64's among them, have him give the sword.
 * - Weblock of Blackthorn's palace: GORN's answer is "hass" and the keyword after it a 0x87, the two strings
 *   swapped - GORN and HASS were to share "He is a prisoner in the dungeon!", and GORN answered "hass".
 * - Sir Arbuthnot of Greyhaven: "Art thou the one true Avatar?" lost the y it listened for, its reply ("'Tis indeed
 *   an honor!", and the Avatar's name asked) standing in the answer's place, where nothing could reach it.
 */
const SCRIPT_FIXES: { who: string; was: number[]; now: number[] }[] = [
  { who: 'Thrud', was: [0x86, 0x08, 0x86, 0x1c], now: [0x86, 0x08, 0x86, 0x28] },
  // gorn | hass | 0x87  ->  gorn | 0x87 | hass
  {
    who: 'Weblock',
    was: [0xe7, 0xef, 0xf2, 0xee, 0, 0xe8, 0xe1, 0xf3, 0xf3, 0, 0x87],
    now: [0xe7, 0xef, 0xf2, 0xee, 0, 0x87, 0, 0xe8, 0xe1, 0xf3, 0xf3],
  },
  // Oh. | 'Tis...  ->  Oh. | y | 'Tis...
  { who: 'Sir Arbuthnot', was: [0xcf, 0xe8, 0xae, 0, 0xa7, 0xd4], now: [0xcf, 0xe8, 0xae, 0, 0xf9, 0, 0xa7, 0xd4] },
];

/**
 * The port's corrections (SCRIPT_FIXES) made to a script, `name` its NPC's: each run of bytes found put right. How many
 * bytes longer the script now is.
 */
export function fixScript(script: Uint8Array, name: string): number {
  let grown = 0;
  for (const fix of SCRIPT_FIXES) {
    if (name !== fix.who) continue;
    for (let i = 0; i + fix.was.length <= script.length; i++) {
      if (!fix.was.every((b, k) => script[i + k] === b)) continue;
      const rest = script.slice(i + fix.was.length);
      script.set(fix.now, i);
      script.set(rest.subarray(0, script.length - i - fix.now.length), i + fix.now.length);
      grown += fix.now.length - fix.was.length;
      i += fix.now.length - 1;
    }
  }
  return grown;
}

/** The NPC's script, from the settlement's TLK file (TALK_127e), with the port's corrections (SCRIPT_FIXES). */
export function loadScript(g: Game, npcTalk: number): void {
  const t = g.talk;
  const file = g.data.files.get(['TOWNE.TLK', 'DWELLING.TLK', 'CASTLE.TLK', 'KEEP.TLK'][(g.s.mapId - 1) >> 3]);
  const count = file[0] | (file[1] << 8);
  let at = 2;
  for (let i = 1; (file[at] | (file[at + 1] << 8)) !== npcTalk && i <= count; i++) at += 4;
  const offset = file[at + 2] | (file[at + 3] << 8);
  t.script.fill(0);
  t.script.set(file.subarray(offset, offset + 0x400));
  let end = file.length;
  for (let i = 0; i < count; i++) {
    const o = file[4 + i * 4] | (file[5 + i * 4] << 8);
    if (o > offset && o < end) end = o;
  }
  t.labels = `${(g.s.mapId - 1) >> 3}:${npcTalk}:`;
  let name = '';
  for (let i = 0; t.script[i] >= 0xa0; i++) name += String.fromCharCode(t.script[i] & 0x7f);
  const grown = fixScript(t.script, name);
  // Their own words as they now say them (a word put right is theirs; Weblock's stray "hass" is not).
  t.own = new Set(scriptSpeech(t.script.subarray(0, Math.min(end - offset + grown, 0x400)), g.data.table(0x24ea, 0x80)));
}

// --- Printing words ---------------------------------------------------------------------

/** TALK_04e2: print the word built so far (runes where bit 7 is clear), wrapping at the window's width. */
function flushWord({ g, t }: Talk): void {
  if (t.word.length !== 0) {
    // A word in runes reads into English in the colour of its kind (the Standard look's): a mantra blue, a dungeon's
    // Word red, the rest grey (runeWords.ts).
    const runes = runesRead(t.word);
    if (runes) g.p.fx.readInk?.(RUNE_INK[runeKind(runes)]);
    // (Kept with each glyph too: one written off the screen, for the Dialog setting's box, is drawn later: speech.ts.)
    if (runes) g.text.ink = RUNE_INK[runeKind(runes)];
    for (const b of t.word) {
      g.text.font = (b & 0x80) === 0 ? 1 : 0;
      const c = b & 0x7f;
      if (g.text.win.x !== 0 || c !== 0x20) {
        if (t.lastX < 0xf || c !== 0x0a) {
          if (c !== 0x0a) t.lastX = g.text.win.x;
          g.printChar(c);
        } else if (c === 0x0a) {
          t.lastX = 0;
          g.gap();
        }
      } else g.gap(); // a space the line's end has swallowed still parts two words, for whoever is listening
    }
    t.word = [];
    g.text.font = 0;
    if (runes) g.p.fx.readInk?.(null);
    g.text.ink = null;
  }
}

/** TALK_0574: add a letter to the word; a space or newline ends it (breaking the line if it will not fit). */
function addLetter(k: Talk, b: number): void {
  const { g, t } = k;
  if (t.word.length !== 0x10) {
    t.word.push(b);
    if (b !== 0x8a && b !== 0xa0) return;
    if (g.text.win.x + t.word.length >= wrapAt(g)) g.printChar('\n');
  }
  flushWord(k);
}

/**
 * The column a word must end before, or begin a new line (TALK_0574's 0x12: the log's sixteen letters and two): the
 * window's width and two, for the Dialog setting's panel too (speech.ts).
 */
const wrapAt = (g: Game): number => g.text.win.right - g.text.win.left + 3;

/** A letter added (addLetter), the box paged first where the word it ends would be written past it (speech.ts). */
async function addSpoken(k: Talk, b: number): Promise<void> {
  const { g, t } = k;
  // A quotation mark closing the description, with none opened (1988's Geoffrey: "a large and impressive fighter.""):
  // a slip of the file's, not their words beginning - with Play left out, the description the log's to its end.
  if (k.describing && b === 0xa2 && speech.speechOn(g) && k.spoken !== undefined && !/\s/.test(String.fromCharCode(k.spoken & 0x7f)))
    return;
  // A script whose description goes on to its greeting and its first "Your interest?" itself (Gwenno's, knowing the
  // party): their words begin at their first quote, in the Dialog setting's box.
  if (k.describing && b === 0xa2) {
    k.describing = false;
    flushWord(k);
    speech.begin(g);
  }
  // A word ended: the row it is to be written on - this one, or the next where it will not fit - room in the box made
  // for it first (speech.ts).
  if (b === 0x8a || (b === 0xa0 && t.word.length !== 0)) {
    const w = g.text.win;
    await speech.room(g, w.x !== 0 && w.x + t.word.length >= wrapAt(g) ? 1 : 0);
  }
  addLetter(k, b);
  k.spoken = b;
}

const printCr = (k: Talk): Promise<number> => processChar(k, 0x80 | 0x0d);

/**
 * The lines' ends after the party's words in the log, before the reply: 1988's two, an empty line - or none with the
 * Dialog setting's Play, where the reply is the box's and the log a list of what was asked, a word to a line (the
 * port's).
 */
async function afterWords(k: Talk): Promise<void> {
  if (speech.speechOn(k.g)) return;
  await printCr(k);
  await printCr(k);
}
const printQuote = (k: Talk): Promise<number> => processChar(k, 0x80 | 0x22);

// --- Walking the script -------------------------------------------------------------------

/** TALK_0728: skip to after `a` (true) or `b` (false). */
function skip({ t }: Talk, a: number, b: number): boolean {
  for (;;) {
    const c = t.script[t.at++];
    if (c === a) return true;
    if (c === b) return false;
    if (t.at >= t.script.length) return false;
  }
}

/** TALK_075a: to the start of string `n`. */
function seek(k: Talk, n: number): void {
  k.t.at = 0;
  for (; n !== 0; n--) skip(k, 0, 0x90);
}

/** TALK_0788: say the string from here; true if the conversation ends. */
async function speak(k: Talk): Promise<boolean> {
  const t = k.t;
  t.spokeAt.add(t.at);
  while (t.script[t.at] !== 0) {
    if ((await processChar(k, t.script[t.at++])) !== 0) return true;
  }
  return false;
}

async function speakNth(k: Talk, n: number): Promise<boolean> {
  seek(k, n);
  return speak(k);
}

/** TALK_07be: the second of two alternatives. */
async function speakAlternative(k: Talk): Promise<boolean> {
  const t = k.t;
  t.at++;
  while (t.script[t.at] === 0) t.at++;
  while (t.script[t.at++] !== 0);
  return speak(k);
}

/** TALK_07e4. */
async function avatarName(k: Talk): Promise<void> {
  for (const c of k.g.s.members[0].name) await processChar(k, c.charCodeAt(0) | 0x80);
}

/** TALK_0000: compare, ignoring case and bit 7. */
function sameName(a: number[], b: number[]): boolean {
  for (let i = 0; ; i++) {
    const x = a[i] & 0x7f;
    const y = b[i] & 0x7f;
    const ux = x >= 0x61 && x <= 0x7a ? x - 0x20 : x;
    const uy = y >= 0x61 && y <= 0x7a ? y - 0x20 : y;
    if (ux !== uy) return false;
    if ((a[i + 1] ?? 0) === 0 && (b[i + 1] ?? 0) === 0) return true;
  }
}

/**
 * The party's panel drawn again in the midst of the townsman's words: the window they were written in chosen again
 * after (drawVitals leaves the log chosen, as 1988 did - where the Dialog setting's box is wanted, not there).
 */
function vitals(g: Game): void {
  const was = g.text.current;
  drawVitals(g);
  g.text.select(was);
}

/** TALK_080a: the NPC joins the party (found in the roster by the first three letters of its name). */
async function join(k: Talk): Promise<number> {
  const { g, t } = k;
  const s = g.s;
  const back = t.at;
  if (s.partySize === 6) {
    await getChar(g);
    g.say(0x9348); // "\"Thou hast no room for me in thy party! "
    g.say(0x9372); // "Seek me again if one of thy members doth leave\nthee."
    return 0;
  }
  seek(k, 0);
  const name = [...t.script.subarray(t.at, t.at + 3), 0];
  t.at += 3;
  let i = 0xf;
  for (;;) {
    const roster = [...s.members[i].b.subarray(0, 3), 0];
    if (sameName(name, roster)) break;
    if (--i === 0) {
      addLetter(k, 0x22);
      addLetter(k, 10);
      g.say(0x93a8); // "\nSystem Error -\nNo Match!"
      t.at = back;
      return 1;
    }
  }
  s.members[i].mapId = 0;
  const tmp = s.members[i].b.slice();
  s.members[i].b.set(s.members[s.partySize].b);
  s.members[s.partySize].b.set(tmp);
  s.partySize++;
  setNpcKilled(g, t.npc);
  removeNpc(g, t.npc);
  vitals(g);
  flushWord(k);
  t.at = back;
  return 1;
}

/** TALK_05b6: the NPC asks for gold (three digits); a beggar given to after a while raises karma. */
async function payGold(k: Talk): Promise<number> {
  const { g, t } = k;
  const s = g.s;
  const amount = (t.args[0] & 0x7f) * 100 + (t.args[1] & 0x7f) * 10 + (t.args[2] & 0x7f) - 0x14d0;
  if (s.gold >= amount) {
    s.gold -= amount;
    t.keysBefore = null;
    vitals(g);
    // The Modern karma: alms to a beggar, each once a game day (modernKarma.ts); 1988's, below, as ever.
    if ((actor(g, s.npcs[t.npc].actor).tile & 0xfc) === 0x6c) modern.alms(g, t.npc);
    if ((actor(g, s.npcs[t.npc].actor).tile & 0xfc) === 0x6c && s.turn >= 100) {
      s.turn = 0;
      s.karma = inc(s.karma, 1, 99);
      if (s.gold === 0) s.karma = inc(s.karma, 2, 99);
    }
    return 0;
  }
  // Jeremy's keys, given already: one who cannot pay for them keeps up to five of all held (JEREMY).
  settleKeys(g);
  t.word = [];
  g.printChar('"');
  g.say(0x9328); // "Thou hast not enough gold!"
  g.printChar('"');
  g.say(0x9344); // "\n\n"
  t.pending = t.argCount = 0;
  return interest(k);
}

/** TALK_0682: a gift: equipment below 0x40, else food, gold, keys, gems, torches, grapple, carpet, sextant, spyglass, badge, skull key. */
function give(g: Game, item: number): void {
  const s = g.s;
  if (item < 0x40) {
    if (isAmmo(item)) addAmmo(g, item, 1);
    else s.equipment[item] = inc(s.equipment[item], 1, 99);
    return;
  }
  switch (item) {
    case 0x41:
      s.food = inc(s.food, 1, 9999);
      vitals(g);
      break;
    case 0x42:
      s.gold = inc(s.gold, 1, 9999);
      vitals(g);
      break;
    case 0x43:
      s.keys = inc(s.keys, 1, 99);
      break;
    case 0x44:
      s.gems = inc(s.gems, 1, 99);
      break;
    case 0x45:
      s.torches = inc(s.torches, 1, 99);
      break;
    case 0x46:
      s.grapple = inc(s.grapple, 1, 99);
      break;
    case 0x47:
      s.carpets = inc(s.carpets, 1, 99);
      break;
    case 0x48:
      s.sextants = 0xff;
      break;
    case 0x49:
      s.spyglasses = 0xff;
      break;
    case 0x4a:
      s.blackBadge = 0xff;
      break;
    case 0x4b:
      s.skullKeys = inc(s.skullKeys, 1, 99);
      break;
  }
}

// --- Keywords, questions and answers --------------------------------------------------------

/** The typed words match a keyword (TALK_0b04's test: at the start, or after a space). */
function matches(word: string, typed: string): boolean {
  return saysWord(word, typed);
}

/** TALK_099a: to keyword `n`'s string; false if there are no more. */
function toKeyword(k: Talk, n: number): boolean {
  k.t.at = 0;
  for (let i = n * 2 + 5; i !== 0; i--) if (!skip(k, 0, 0x90)) return false;
  return true;
}

/** Read a keyword string of the script (letters with bit 7 cleared) at the reading position. */
function scriptWord({ t }: Talk): string {
  let s = '';
  for (let i = t.at; t.script[i] !== 0 && i < t.script.length; i++) s += String.fromCharCode(t.script[i] & 0x7f);
  return s;
}

/** TALK_09d8: find the NPC's own keyword that was typed. */
function findKeyword(k: Talk): boolean {
  const t = k.t;
  t.keyword = 0;
  for (;;) {
    if (!toKeyword(k, t.keyword)) return false;
    if (matches(scriptWord(k), t.typed)) return true;
    t.at++;
    t.keyword++;
  }
}

/**
 * TALK_0a2c: print what is waiting, then read the player's words. Where
 * the keyboard is read as a controller there is no comfortable way to
 * type, so the player is offered the words they have learnt that this
 * townsman answers (menu.ts sayMenu), and nothing they have not - a
 * word read in a guide is added under Cheats (Add word).
 */
async function readWords(k: Talk): Promise<void> {
  flushWord(k);
  const { g, t } = k;
  t.chosen = null;
  // The party's words in the log; the townsman's after them in the Dialog setting's panel (speech.ts).
  await speech.listen(g);
  try {
    await partyWords(k);
  } finally {
    speech.speak(g);
  }
}

/** What the party says: typed, or chosen from the talk's menus. */
async function partyWords(k: Talk): Promise<void> {
  const { g, t } = k;
  if (g.options.input !== 'controller') {
    t.typed = await getString(g, 0xf);
    return;
  }
  // What has been said so far in this conversation is learnt before the choice is offered, so that a word a
  // townsman has just let fall can be asked about while still standing before them.
  g.words.learn(g, g.recording ?? '');
  const { answerMenu, sayMenu } = await import('./talkMenus.ts');
  t.echo = null;
  // Asked a question, the player answers it: yes, no, or a word the question is listening for that they have heard
  // somewhere. Asked their name, they give it. Otherwise it is their turn to ask.
  if (k.naming) t.typed = await answerMenu(g, [], g.s.members[0].name);
  else if (t.responding !== 0) {
    // A question that asks itself again on a wrong answer, and listens for something the player has not heard, is
    // a riddle: answered from a list of its answer's letters in other orders, or walked away from.
    const expected = answersOf(k);
    const unheard = expected.some((stub) => !/^(y|ye|yes|n|no)$/i.test(stub) && !g.words.forStub(stub));
    if (unheard && asksAgain(k)) {
      const tried = t.tried.get(t.label) ?? new Set<string>();
      t.tried.set(t.label, tried);
      t.typed = await answerMenu(g, expected, undefined, { tried });
    } else t.typed = await answerMenu(g, expected, undefined, undefined, asksAgain(k));
  } else t.typed = await sayMenu(g, keywordsOf(k), t.own);
  // In the log, what was said - or with the Dialog setting's Play, the menu's label for it, as the menu showed it
  // (":Busboy", not the word said, "busboy"; the port's). The townsman is told the word either way.
  if (t.typed !== '\x1b') g.print(speech.speechOn(g) && t.echo !== null ? t.echo : t.typed);
  t.echo = null;
  g.printChar('\n');
}

/** A keyword the NPC answers, and where its answer leads (`dest`): keywords with the same one say the same. */
export interface Keyword {
  stub: string;
  dest: string;
  /**
   * Whether its reply has more to say now than was heard of it (moreToHear): a question its karma or the townsman's
   * knowing the Avatar opens that has not been asked, or an answer its question listens for, known now and never given.
   */
  more?: boolean;
}

/**
 * What a reply leads to that may be heard or not as things stand (Keyword.more): a question a karma or the townsman's
 * knowing the Avatar sends it to (`word` none), or a question's answer (`word`). Each holds where it is reached: the
 * townsman knowing the Avatar as the reply is asked, or not (`met`, where that decides), the karma between `karma` and
 * `below`, and the answer it lies behind (`via`, `a<label>:<word>` as asked marks it) - a choice not taken is not more.
 */
interface Opening {
  label: number;
  met?: boolean | undefined;
  karma: number;
  below: number;
  via?: string | undefined;
  word?: string;
  /** Every answer the question listens for: where any has been given, the question has been answered. */
  answers?: string[];
}

/** A way through a reply: whether the townsman knows the Avatar, whether that has been asked, the karma, the answer behind. */
interface Way {
  met: boolean;
  asked: boolean;
  karma: number;
  below: number;
  via?: string | undefined;
}

/**
 * The openings of a reply, following the script as processChar does: a question once gone to is the conversation's
 * from there (TALK_0c5c asks it, then "Your interest?"), the rest of the reply unsaid; 0x8c goes to its question where
 * the townsman knows the Avatar, else on; 0xfe goes to its question at its karma, else on. The arguments of 0x85
 * (three) and 0x86 (one) are passed over.
 */
function openingsOf(script: Uint8Array, reply: string): Opening[] {
  const out: Opening[] = [];
  const seen = new Set<string>();
  const labelAt = (label: number): number => {
    for (let i = 0; i + 1 < script.length; i++)
      if (script[i] === 0x90 && script[i + 1] === label && (i === 0 || script[i - 1] === 0)) return i;
    return -1;
  };
  // The zero-ended strings of a question: its text, the reply to any other answer, then answer and reply in turn.
  const strings = (from: number): number[][] => {
    const parts: number[][] = [];
    let part: number[] = [];
    for (let i = from; i < script.length; i++) {
      if (script[i] === 0) {
        parts.push(part);
        part = [];
        if (script[i + 1] === 0x90) break;
      } else part.push(script[i]);
    }
    return parts;
  };
  const opening = (label: number, w: Way): Opening => ({
    label,
    met: w.asked ? w.met : undefined,
    karma: w.karma,
    below: w.below,
    via: w.via,
  });
  const follow = (label: number, w: Way): void => {
    if (label < 0x91 || label > 0x9e) return;
    const at = labelAt(label);
    if (at < 0) return;
    const key = `${label}.${w.met}.${w.asked}.${w.karma}.${w.below}.${w.via}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (w.asked || w.karma > 0 || w.below <= 99) out.push(opening(label, w));
    const parts = strings(at + 2);
    const answers: string[] = [];
    for (let i = 2; i + 1 < parts.length; i += 2) answers.push(String.fromCharCode(...parts[i].map((c) => c & 0x7f)).toLowerCase());
    for (const word of answers)
      if (!/^(y|ye|yes|n|no)$/i.test(word) && word.trim().length >= 2) out.push({ ...opening(label, w), word, answers });
    // The question itself may be only the way on (Joshua's 0x92: if he knows the Avatar, 0x93), then its replies.
    walk(parts[0] ?? [], w);
    walk(parts[1] ?? [], w);
    for (let i = 2; i + 1 < parts.length; i += 2) walk(parts[i + 1], { ...w, via: `a${label}:${answers[(i - 2) / 2]}` });
  };
  const walk = (bytes: number[], w: Way): void => {
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if (b === 0x82 || b === 0x84) return; // the conversation over, or joined
      if (b === 0x85) i += 3;
      else if (b === 0x86) i += 1;
      // (0x88 asks the name: given, the townsman knows the Avatar from then on, which `met` covers; kept back, it is a
      // choice made, as an answer not given is.)
      else if (b === 0x8c) {
        const to = bytes[i + 1];
        i += 1;
        w = { ...w, asked: true };
        if (w.met) {
          if (to !== undefined) follow(to, w);
          return;
        }
      } else if (b === 0xfe) {
        const [min, to] = [bytes[i + 1] ?? 0, bytes[i + 2]];
        i += 2;
        if (to !== undefined && min < w.below) follow(to, { ...w, karma: Math.max(w.karma, min) });
        w = { ...w, below: Math.min(w.below, min) };
        if (w.below <= w.karma) return;
      } else if (b >= 0x91 && b <= 0x9e) {
        follow(b, w);
        return;
      }
    }
  };
  const bytes = [...reply].map((c) => c.charCodeAt(0));
  for (const met of [false, true]) walk(bytes, { met, asked: false, karma: 0, below: 100 });
  return out;
}

/** Whether an opening may be heard now and has not been (talk.ts asked marks a question asked, and its answer). */
function moreToHear(g: Game, npc: number, openings: Opening[]): boolean {
  const s = g.s;
  const heard = (n: string): boolean => g.words.wasHeard(s.mapId, npc, n);
  const karma = modern.karmaInUse(g);
  return openings.some((o) => {
    if (o.via !== undefined && !heard(o.via)) return false;
    if (o.met !== undefined && hasMet(g, npc) !== o.met) return false;
    if (karma < o.karma || karma >= o.below) return false;
    if (o.word === undefined) return !heard(`q${o.label}`);
    // A question asked and given none of what it listens for, one of which is known now.
    return heard(`q${o.label}`) && !o.answers!.some((a) => heard(`a${o.label}:${a}`)) && g.words.forStub(o.word) !== null;
  });
}

/**
 * Every keyword this NPC answers, in the order the script keeps them, each with where its answer leads: the answer
 * itself, or - where the answer is only "the next one's" (0x87, TALK_07be), as a run of words sharing one reply is
 * written - the answer it passes on to, followed to the end of the run.
 */
export function keywordsOf(k: Talk): Keyword[] {
  const t = k.t;
  const was = t.at;
  const stubs: string[] = [];
  const answers: string[] = [];
  for (let n = 0; toKeyword(k, n); n++) {
    const word = scriptWord(k);
    // The keywords end where the questions begin (0x90) or the script does. One that is no word - Weblock's 0x87,
    // where his file lost a keyword after GORN - keeps its place, never offered (findKeyword counts it too), and
    // those after it are his still: typed, 1988 answered them all.
    const raw = t.script[t.at];
    if (!word || (raw >= 0x90 && raw <= 0x9f)) break;
    stubs.push(word.charCodeAt(0) < 0x20 ? '' : word);
    skip(k, 0, 0x90);
    let answer = '';
    for (let i = t.at; i < t.script.length && t.script[i] !== 0; i++) answer += String.fromCharCode(t.script[i]);
    answers.push(answer);
  }
  t.at = was;
  const PASS_ON = String.fromCharCode(0x87);
  return stubs.map((stub, n) => {
    let to = n;
    while (answers[to] === PASS_ON && to + 1 < answers.length) to++;
    return { stub, dest: answers[to], more: moreToHear(k.g, t.npc, openingsOf(t.script, answers[to])) };
  });
}

/** TALK_0a3c: the farewell. */
async function farewell(k: Talk): Promise<number> {
  await printQuote(k);
  if (!(await speakNth(k, 4))) {
    await printQuote(k);
    await printCr(k);
  }
  return 1;
}

/** TALK_0a54: the standard keywords: NAME, LOOK/JOB... (0-4 by the table D_4aa8), and swearing. */
async function standardKeyword(k: Talk, which: number): Promise<number> {
  const { g, t } = k;
  switch (which) {
    case 0:
      if (t.responding !== 0) return 2;
      g.words.markHeard(g.s.mapId, t.npc, 'name');
      g.say(0x93c2); // "\"My name is "
      if (await speakNth(k, 0)) return 1;
      await printQuote(k);
      await printCr(k);
      await printCr(k);
      return 0;
    case 1:
    case 2:
      if (t.responding !== 0) return 2;
      g.words.markHeard(g.s.mapId, t.npc, 'job');
      await printQuote(k);
      if (await speakNth(k, 3)) return 1;
      await printQuote(k);
      await printCr(k);
      await printCr(k);
      return 0;
    case 3:
    case 4:
      if (t.responding !== 0) return 2;
      return farewell(k);
    default:
      g.say(0x93d0); // "\"With language like that, how did you become an Avatar?"
      await printQuote(k);
      await printCr(k);
      await printCr(k);
      for (let i = 0; i < 0x1c; i++) {
        updateFrame(g);
        if (g.p.pollKey() !== 0) break;
        await g.p.sleep(1000 / 18.2);
      }
      g.p.flushKeys();
      return 0;
  }
}

/** Try the standard keywords (D_4aa8, 34 of them) against what was typed; -1 if none. */
async function tryStandard(k: Talk): Promise<number> {
  const words = k.g.data.table(0x4aa8, 0x22);
  let result = -1;
  for (let i = 0; i < 0x22; i++) {
    if (matches(words[i], k.t.typed)) {
      result = await standardKeyword(k, i);
      if (result === 0 || result === 1) return result;
    }
  }
  return result;
}

/** TALK_0b04: "Your interest?" until the player says nothing (bye). */
async function interest(k: Talk): Promise<number> {
  const { g, t } = k;
  k.describing = false;
  for (;;) {
    t.responding = 0;
    // A gift of Jeremy's keys not paid for by the time he asks what else (JEREMY).
    settleKeys(g);
    await speech.listen(g); // the prompt and the party's words in the log (speech.ts)
    // With Play the townsman's words are the box's, and the log a list of what the party asked: "Your interest?" once
    // in it, then its colon alone (the port's). The conversation heard keeps it whole, where the journal parts the
    // answers by it (journal.ts noteConversation).
    if (k.prompted && speech.speechOn(g)) {
      if (g.recording !== null) g.recording += g.t(0x9408).replace(/:$/, '');
      g.printChar(':');
    } else g.say(0x9408); // "Your interest?\n:"
    k.prompted = true;
    await readWords(k);
    if (t.typed.length === 0) {
      await speech.listen(g);
      // (With Play a word to a line, no empty line after it: afterWords.)
      g.print(speech.speechOn(g) ? g.t(0x941a).replace(/\n\n$/, '\n') : g.t(0x941a)); // "BYE\n\n"
      speech.begin(g);
      return farewell(k);
    }
    await speech.listen(g);
    await afterWords(k);
    speech.begin(g); // the reply, the panel afresh
    const r = await tryStandard(k);
    if (r === 1) return 1;
    if (r !== 0) {
      if (!findKeyword(k)) {
        // Offered and not answered (it can happen where a keyword needs a flag): asked, all the same.
        if (t.chosen !== null) g.words.markHeard(g.s.mapId, t.npc, t.chosen);
        g.say(0x9420); // "\"I cannot help thee with that."
        await printQuote(k);
        await printCr(k);
        await printCr(k);
      } else {
        // This one's answer to that word has now been heard: the say menu greys it - and the line that was chosen,
        // which is another where two of their keywords begin alike and the first of them answers for both.
        g.words.markHeard(g.s.mapId, t.npc, t.keyword);
        if (t.chosen !== null) g.words.markHeard(g.s.mapId, t.npc, t.chosen);
        await printQuote(k);
        if (await speakNth(k, t.keyword * 2 + 6)) return 1;
        await printQuote(k);
        await printCr(k);
        await printCr(k);
      }
    }
  }
}

/** TALK_093a: to the labelled question and ask it. */
async function askLabel(k: Talk): Promise<boolean> {
  const t = k.t;
  t.at = 0;
  while (t.script[t.at] !== t.label) skip(k, 0x90, 0x9f);
  t.at++;
  return speak(k);
}

/** TALK_0bd4: find the question's expected answer among its answers. */
function findAnswer(k: Talk): boolean {
  const t = k.t;
  t.at = 0;
  while (t.script[t.at] !== t.label) skip(k, 0x90, 0x9f);
  skip(k, 0, 0x9f);
  skip(k, 0, 0x9f);
  for (;;) {
    if (matches(scriptWord(k), t.typed)) return true;
    if (!skip(k, 0, 0x90)) return false;
    if (!skip(k, 0, 0x90)) return false;
  }
}

/** Whether the question at the current label is asked again when answered wrongly: its reply to any other answer ends by calling its own label. */
function asksAgain(k: Talk): boolean {
  const t = k.t;
  const was = t.at;
  t.at = 0;
  while (t.at < t.script.length && t.script[t.at] !== t.label) skip(k, 0x90, 0x9f);
  skip(k, 0, 0x9f); // past the question, to the reply to any other answer
  let again = false;
  for (let i = t.at; i < t.script.length && t.script[i] !== 0; i++) if (t.script[i] === t.label) again = true;
  t.at = was;
  return again;
}

/** The answers the question at the current label is looking for (its script's own list), as written there. */
function answersOf(k: Talk): string[] {
  const t = k.t;
  const was = t.at;
  const out: string[] = [];
  t.at = 0;
  while (t.at < t.script.length && t.script[t.at] !== t.label) skip(k, 0x90, 0x9f);
  skip(k, 0, 0x9f);
  skip(k, 0, 0x9f);
  for (let n = 0; n < 12 && t.at < t.script.length; n++) {
    const word = scriptWord(k);
    if (!word || word.charCodeAt(0) < 0x20) break;
    out.push(word);
    if (!skip(k, 0, 0x90) || !skip(k, 0, 0x90)) break;
  }
  t.at = was;
  return out;
}

/** TALK_0960: the reply to the matched answer. */
async function replyToAnswer(k: Talk): Promise<boolean> {
  skip(k, 0, 0x90);
  return speak(k);
}

/** TALK_096e: the reply to any other answer. */
async function replyOtherwise(k: Talk): Promise<boolean> {
  const t = k.t;
  t.at = 0;
  while (t.script[t.at] !== t.label) skip(k, 0x90, 0x9f);
  skip(k, 0, 0x9f);
  return speak(k);
}

/**
 * A question, and the Modern karma's tint on it (modernKarma.ts): where the answer - or the alms in its reply - moved
 * the karma, the words since the question was asked are tinted, a rise faintly blue, a fall faintly red.
 */
async function question(k: Talk): Promise<number> {
  const { g } = k;
  const since = modern.lineMark(g);
  const before = { ...g.karmaMoves };
  try {
    return await asked(k);
  } finally {
    modern.tint(g, modern.movedSince(g, before), since);
  }
}

/** TALK_0c5c: a question: its answer, the reply, then back to "Your interest?". */
async function asked(k: Talk): Promise<number> {
  const { g, t } = k;
  // The Modern karma: the question asked (one that counts by being reached), and below, the answer.
  modern.asked(g, t.labels, t.label);
  // Asked, and below its answer given: what the Say list looks for before greying a reply (moreToHear).
  g.words.markHeard(g.s.mapId, t.npc, `q${t.label}`);
  let r: number;
  do {
    await printQuote(k);
    if (await askLabel(k)) return 1;
    await printQuote(k);
    do {
      await printCr(k);
      await printCr(k);
      t.responding = 0xff;
      await speech.listen(g);
      g.say(0x9440); // "You respond-\n:"
      await readWords(k);
      // Walked away from a riddle (menu.ts LEAVE): the conversation ends, as at a farewell.
      if (t.typed === '\x1b') {
        t.typed = '';
        t.responding = 0;
        await printCr(k);
        return farewell(k);
      }
      if (t.typed.length === 0) g.say(0x9450); // "\n\n\"What didst thou say?"
    } while (t.typed.length === 0);
    await speech.listen(g);
    await afterWords(k);
    speech.begin(g); // the reply, the panel afresh
    r = await tryStandard(k);
    if (r === 1) return 1;
  } while (r === 0);
  await printQuote(k);
  const found = findAnswer(k);
  if (found) g.words.markHeard(g.s.mapId, t.npc, `a${t.label}:${scriptWord(k).toLowerCase()}`);
  modern.answered(g, t.labels, t.label, found ? scriptWord(k) : null, t.typed);
  const ended = found ? await replyToAnswer(k) : await replyOtherwise(k);
  if (!ended) {
    await printQuote(k);
    await printCr(k);
    await printCr(k);
    return interest(k);
  }
  return 1;
}

/** TALK_0d42, TALK_0d7a: the NPC knows the Avatar's name. */
function setMet(g: Game, npc: number): void {
  g.s.npcMet[(g.s.mapId - 1) * 4 + (npc >> 3)] |= 1 << (npc & 7);
}
function hasMet(g: Game, npc: number): boolean {
  return (g.s.npcMet[(g.s.mapId - 1) * 4 + (npc >> 3)] & (1 << (npc & 7))) !== 0;
}

/** TALK_0dbe: the argument bytes of a pending action. */
async function actionArg(k: Talk, b: number): Promise<number> {
  const { g, t } = k;
  switch (t.pending) {
    case 0x85:
      t.args[t.argCount++] = b;
      if (t.argCount !== 3) return 0;
      if ((await payGold(k)) !== 0) return 1;
      t.pending = t.argCount = 0;
      return 0;
    case 0x86:
      if ((b & 0x7f) === 0x43 && t.labels === JEREMY && t.keysBefore === null) t.keysBefore = g.s.keys;
      give(g, b & 0x7f);
      t.pending = t.argCount = 0;
      return 0;
    case 0x8c:
      t.pending = t.argCount = 0;
      if (!hasMet(g, t.npc)) return 0;
      if (b === 0xff) return interest(k);
      t.label = b;
      return question(k);
    case 0xfe:
      t.args[t.argCount++] = b;
      if (t.argCount !== 2) return 0;
      t.pending = t.argCount = 0;
      if (modern.karmaInUse(g) < t.args[0]) return 0; // the karma the rules read (modernKarma.ts)
      t.label = t.args[1];
      return question(k);
    default:
      t.pending = t.argCount = 0;
      return 0;
  }
}

/** TALK_0e78: "What is thy name?" — a party member's name (first four letters) makes a friend. */
async function askName(k: Talk): Promise<void> {
  const { g, t } = k;
  await printQuote(k);
  flushWord(k);
  g.say(0x9468); // "What is thy name?\"\n"
  await speech.listen(g); // the party's answer, in the log (speech.ts)
  // (Its line's end before it is for the question in the log above it; with Play the question is the box's, and the
  // log a word to a line: afterWords.)
  g.print(speech.speechOn(g) ? g.t(0x947c).replace(/^\n/, '') : g.t(0x947c)); // "\nYou respond-\n:"
  k.naming = true;
  try {
    await readWords(k);
  } finally {
    k.naming = false;
  }
  t.pending = t.argCount = 0;
  if (t.typed.length === 0) {
    g.say(0x948c); // "\n\n\"If you say so..."
    return;
  }
  for (let i = 0; i < g.s.partySize; i++) {
    if (matches(g.s.members[i].name.slice(0, 4), t.typed)) {
      setMet(g, t.npc);
      g.say(0x94a0); // "\n\n\"A pleasure!"
      return;
    }
  }
  g.say(0x94b0); // "\n\n\"If you say so..."
}

/** TALK_0f32_ProcessChar: one byte of script; nonzero ends the conversation. */
async function processChar(k: Talk, b: number): Promise<number> {
  const { g, t } = k;
  if (t.pending !== 0) return actionArg(k, b);
  t.argCount = 0;
  if (b === 0xa2 && t.lastChar === 0xa2) return 0;
  switch (b) {
    case 0x81:
      await avatarName(k);
      break;
    case 0x82:
      return 1;
    case 0x83:
      // In the Dialog setting's panel, the story page's arrow till a key (speech.ts); in the log, 1988's moment.
      if (await speech.pause(g)) return 0;
      for (let i = 0; i < 0x1c; i++) {
        updateFrame(g);
        if (g.p.pollKey() !== 0) break;
        await g.p.sleep(1000 / 18.2);
      }
      g.p.flushKeys();
      return 0;
    case 0x84:
      return join(k);
    case 0x87: {
      const back = t.at;
      if (await speakAlternative(k)) return 1;
      t.at = back;
      return 0;
    }
    case 0x88:
      await askName(k);
      return 0;
    case 0x89:
      g.s.karma = inc(g.s.karma, 1, 99);
      return 0;
    case 0x8a:
      g.s.karma = dec(g.s.karma, 1);
      return 0;
    case 0x8b:
      callGuards(g);
      return 0;
    case 0x8e:
      t.runeMask ^= 0x80;
      return 0;
    case 0xff:
      flushWord(k);
      return interest(k);
    case 0x8f:
      if (!(await speech.pause(g))) await getChar(g);
      return 0;
    case 0xfe:
    case 0x85:
    case 0x86:
    case 0x8c:
      t.pending = b;
      return 0;
    default:
      if (b >= 0x91 && b <= 0x9f) {
        t.label = b;
        return question(k);
      }
      if (b < 0x81) {
        await addSpoken(k, 0xa0);
        const word = g.data.table(0x24ea, 0x80)[b - 1] ?? '';
        for (const c of word) await addSpoken(k, c.charCodeAt(0) | 0x80);
        if (word.length === 0) {
          await addSpoken(k, b);
          return 0;
        }
        t.afterWord = 1;
      } else {
        b |= 0x80;
        if (b === 0x8d) b = 0x8a;
        b &= t.runeMask;
        t.lastChar = b;
        if (t.afterWord !== 0) await addSpoken(k, 0xa0);
        await addSpoken(k, b);
        t.afterWord = 0;
      }
      break;
  }
  return 0;
}

/** TALK_111c: "You see ..." and a greeting: by name if the NPC knows the Avatar, else perhaps its own name. */
async function greet(k: Talk): Promise<number> {
  const { g, t } = k;
  g.say(0x94c4); // "You see "
  k.describing = true;
  if (await speakNth(k, 1)) return 1;
  await printCr(k);
  await printCr(k);
  // The townsman's words from here in the Dialog setting's box (speech.ts) - or from their first quote, begun already.
  if (k.describing) speech.begin(g);
  k.describing = false;
  if (!hasMet(g, t.npc)) {
    if (g.random(0, 1) !== 0) {
      g.say(0x94ce); // "\"I am called "
      if (await speakNth(k, 0)) return 1;
      await printQuote(k);
      await printCr(k);
      await printCr(k);
    }
  } else {
    await printQuote(k);
    if (await speakNth(k, 2)) return 1;
    await printQuote(k);
    await printCr(k);
    await printCr(k);
  }
  return 0;
}

/**
 * TALK_1180: where a Shadowlord of Falsehood haunts, something goes missing while the party talks - no thief seen,
 * only the loss. The port's: the log says what went (#90), where 1988 left the player to find it out.
 */
export async function pickpocket(g: Game): Promise<void> {
  const s = g.s;
  if (s.townAir !== 0) return;
  g.say(0x94dc); // "\nSomething was stolen!\n"
  if (!g.soundOff) await g.sound.sweep(800, 2000, 1, 0x32);
  g.print(`Missing: ${steal(g)}.\n`);
  drawVitals(g);
}

/** What the pickpocket takes, as 1988 chose it: a key, gem or torch, else an armament, a potion, a scroll, gold. */
function steal(g: Game): string {
  const s = g.s;
  if ((s.keys | s.gems | s.torches) !== 0) {
    for (;;) {
      switch (g.random(0, 2)) {
        case 0:
          if (s.keys !== 0) {
            s.keys--;
            return 'a key';
          }
          break;
        case 1:
          if (s.gems !== 0) {
            s.gems--;
            return 'a gem';
          }
          break;
        case 2:
          if (s.torches !== 0) {
            s.torches--;
            return 'a torch';
          }
          break;
      }
    }
  }
  for (let i = 0x2f; i >= 0; i--) {
    if (s.equipment[i] !== 0) {
      if (isAmmo(i))
        spendOne(g, i); // from above the save's 99 first (ammo.ts)
      else s.equipment[i]--;
      if (i === 0x1b) return 'an arrow';
      if (i === 0x1d) return 'a quarrel';
      const name = (g.data.table(0x17f6, 0x30)[i] ?? '').trim();
      return `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name}`;
    }
  }
  for (let i = 7; i >= 0; i--) {
    if (s.potions[i] !== 0) {
      s.potions[i]--;
      return `a potion (${POTION_LONG[i]})`;
    }
  }
  for (let i = 7; i >= 0; i--) {
    if (s.scrolls[i] !== 0) {
      s.scrolls[i]--;
      return `a scroll (${scrollEffect(g, i)})`;
    }
  }
  const was = s.gold;
  s.gold = dec(s.gold, g.random(1, 0xf));
  return `${was - s.gold} gold`;
}

/**
 * The string of `script` (a TLK file's script, as loadScript loads it) from byte `at`, spoken as a conversation says
 * it - its words, letters and runes - for the runes page. It stops at the string's end, and at an action that would
 * ask, join, pay, give or end: all but the Avatar's name, a pause, a wait for a key, runes on and off and a new line.
 */
export async function recite(g: Game, script: Uint8Array, at: number): Promise<void> {
  const k: Talk = { g, t: g.talk };
  const t = g.talk;
  t.script.fill(0);
  t.script.set(script.subarray(0, t.script.length));
  Object.assign(t, { at, runeMask: 0xff, word: [], pending: 0, afterWord: 0, lastX: g.text.win.x, lastChar: 0 });
  // A question's label before its answer, which a conversation reaches the answer by.
  while (t.script[t.at] >= 0x90 && t.script[t.at] <= 0x9f) t.at++;
  const said = new Set([0x81, 0x83, 0x8d, 0x8e, 0x8f]);
  while (t.at < t.script.length && t.script[t.at] !== 0) {
    const b = t.script[t.at++];
    if ((b >= 0x81 && b <= 0x9f && !said.has(b)) || b >= 0xfe) break; // 0xfe, 0xff: an argument, the player's turn
    if ((await processChar(k, b)) !== 0) break;
  }
  flushWord(k);
  g.text.font = 0;
}

/** Whom a script is for: its first string, the name ("Sindar... I think" as Sindar), for the journal's clues. */
function scriptName(script: Uint8Array): string {
  let name = '';
  for (let i = 0; i < script.length && script[i] !== 0; i++) name += String.fromCharCode(script[i] & 0x7f);
  return /^[A-Za-z][A-Za-z' ]*[A-Za-z]/.exec(name)?.[0] ?? '';
}

/** TALK_127e: a conversation with the NPC whose script is number `n`. */
async function conversation(g: Game, n: number): Promise<void> {
  const k: Talk = { g, t: g.talk };
  loadScript(g, n);
  g.talk.tried.clear();
  g.talk.spokeAt.clear();
  g.recording = '';
  g.recordWindow = g.text.current; // what the borders print while they talk is nobody's words
  let ended = false;
  try {
    if ((await greet(k)) === 0 && (await interest(k)) === 0) await farewell(k);
    ended = true;
  } finally {
    // The Dialog setting's panel read to its end (a key) and put away (speech.ts) - not where the talk broke off.
    await speech.end(g, ended);
    g.covers.clear(); // nothing of the talk over the map any more: all of it drawn again
    // Or by the time the talk ends: refused, he ends it ("Scoundrel!").
    settleKeys(g);
    const heard = g.recording;
    g.recording = null;
    g.recordWindow = null;
    g.words.learn(g, heard ?? '');
    heardPlaces(g, heard ?? ''); // the places named, for the map (the port's)
    heardOfThings(g, heard ?? '', scriptName(g.talk.script)); // the journal's mysteries
    heardLines(g, g.talk.labels, g.talk.spokeAt); // the place's clues heard (the journal's Places)
    noteConversation(g, heard, scriptName(g.talk.script));
  }
  await pickpocket(g);
}

// --- Who answers -------------------------------------------------------------------------------

/** TALK_00ac. */
async function askPay(g: Game): Promise<boolean> {
  g.say(0x9052); // "\n\nDost thou pay?\n\n:"
  for (;;) {
    const c = await getCharYN(g);
    if (c === 0x59) {
      g.say(0x9066); // "Yes\n"
      return true;
    }
    if (c === 0x4e) break;
  }
  g.say(0x906c); // "No!\n"
  return false;
}

/** TALK_01e2: the guards' demands: Trinsic's charity, Blackthorn's tribute, the password at his palace. Nonzero means arrest. */
async function guardDemands(g: Game): Promise<number> {
  const s = g.s;
  if (s.mapId !== 0x12) {
    if (s.mapId === 5) {
      g.printChar('"');
      g.say(0x90a2); // "Thou wilt give\nhalf thy gold to\ncharity!"
      g.printChar('"');
      if (!(await askPay(g))) return 1;
      s.gold = Math.trunc(s.gold / 2);
      drawVitals(g);
      return 0;
    }
    let tribute = 0;
    for (let i = 0; i < s.partySize; i++) if (s.members[i].status !== 0x44) tribute += 10;
    g.say(0x90cc); // "A guard demands\na "
    g.printNumber(tribute, 2, ' ');
    g.say(0x90e0); // " gp tribute\nto Blackthorn!"
    if (!(await askPay(g))) return 1;
    if (s.gold >= tribute) {
      s.gold -= tribute;
      drawVitals(g);
      return 0;
    }
    return 1;
  }
  if (g.regalia === 0x1d) {
    // the Black Badge worn
    g.printChar('"');
    g.say(0x90fc); // "Give now the\npassword, bearer\nof the Badge!"
    g.printChar('"');
    g.say(0x9128); // "\n\nYour response?\n"
    const { askWord } = await import('./talkMenus.ts');
    const word = (await askWord(g, 0xe, 'Password', [g.t(0x4a9a)], true)).toUpperCase().slice(0, 4);
    g.printChar('\n');
    if (word === g.t(0x4a9a).toUpperCase()) {
      g.printChar('\n');
      g.printChar('"');
      g.say(0x913a); // "Pass, friend!"
      g.printChar('"');
      g.printChar('\n');
      return 0;
    }
  }
  return 1;
}

/** TALK_031e_TalkToNpc: nonzero if the talk ends in an arrest. */
export async function talkToNpc(g: Game, npc: number): Promise<number> {
  const s = g.s;
  g.printChar('\n');
  g.talk.npc = npc;
  const me = s.npcs[npc];
  const sch = s.schedules[npc];
  if (sch.type(me.fe) === 4) {
    sch.setType(me.fe, 1);
  } else if (actor(g, me.actor).tile === 0x70 && ((me.fe & 1) === 0 || me.fa === 0)) {
    g.say(0x9148); // "The guard offers\nno response!\n"
    return 0;
  }
  const talk = me.fa;
  // Their words, with the Dialog setting's Play, in the box by them, as a merchant's are (merchantSpeech.ts).
  const { withSpeaker } = await import('./merchantSpeech.ts');
  if (talk === 0) {
    // A prisoner the party freed (items.ts jimmyCommand), who has no conversation since, as in 1988: their thanks.
    if (g.fog.named.has(freedKey(s.mapId, npc))) await withSpeaker(g, null, async () => g.print('"Thank ye!"\n'));
    else g.say(0x9168); // "No response!\n"
    return 0;
  }
  if (talk < 0x80) {
    await conversation(g, talk);
    return 0;
  }
  if (talk === 0xfd) {
    await withSpeaker(g, null, async () => {
      g.printChar('"');
      g.say(0x9176); // "Don't hurt me!\nPlease go away!"
      g.printChar('"');
      g.printChar('\n');
    });
    return 0;
  }
  if (talk === 0xfe) {
    await begone(g, npc);
    return 0;
  }
  if (talk === 0xff) return withSpeaker(g, null, () => guardDemands(g));
  if ((me.fe & 1) !== 0 && (scheduleSlot(g, npc, s.hour) & 1) !== 0) {
    await merchant(g, talk);
    return 0;
  }
  // (In the Dialog setting's box with Play, the merchant's words: merchantSpeech.ts.)
  const { withMerchantSpeech } = await import('./merchantSpeech.ts');
  await withMerchantSpeech(g, async () => {
    g.say(0x9196); // "A merchant says:\n\"Come see me at\nmy shoppe, "
    g.say(0x91c4); // "when\nit's open!\"\n"
  });
  return 0;
}

/** TALK_0054: a counter or table between the party and whom it talks to. */
export function counter(g: Game, x: number, y: number): boolean {
  switch (tileAt(g, x, y)) {
    case T.T29:
    case T.Table94:
    case T.Table95:
    case T.Table96:
    case T.T97:
    case T.T98:
    case T.T99:
    case T.Table9A:
    case T.Table9B:
    case T.Table9C:
    case T.Desk:
    case T.AE:
    case T.DoorBA:
    case T.DoorBB:
    case T.TableBE:
    case T.CA:
    case T.CB:
      return true;
  }
  return false;
}

/** TALK_041c_TalkCmd: talk to whoever is that way (across a counter too). */
export async function talkCommand(g: Game): Promise<number> {
  const s = g.s;
  if (!(await selectDirection(g))) return 0;
  const dx = s.dx;
  const dy = s.dy;
  let x = dx + s.x;
  let y = dy + s.y;
  if (actorTileAt(g, x, y, s.level) === 0 && counter(g, x, y)) {
    x += dx;
    y += dy;
  }
  if (actorTileAt(g, x, y, s.level) === 0) {
    g.say(0x91d6); // "\nNobody's here!\n"
    return 0;
  }
  const npc = npcOfActor(g, s.dx);
  if (npc < 0) {
    // Someone there who is not a townsperson (a creature, a corpse): the original read before its NPC table here.
    g.say(0x9168); // "No response!\n"
    return 0;
  }
  switch (tileAt(g, x, y)) {
    case T.Bed: {
      g.say(0x91e8); // "\n"Zzzzzz..."\n"
      // When this one wakes, from their own day: the first hour from now their place is not this bed - said in the log,
      // so the party can Wait for them there and then (the port's; once a note in the journal, cluttering it). This
      // hour already, they are only still abed - townsfolk leave their beds a few turns into their hour, some later:
      // stirring, not up at the hour after.
      const sch = s.schedules[npc];
      for (let d = 0; d < 24; d++) {
        const h = (s.hour + d) % 24;
        const k = scheduleSlot(g, npc, h);
        if (sch.x(k) === x && sch.y(k) === y && sch.z(k) === s.level) continue;
        g.print(d === 0 ? 'The sleeper stirs.\n' : `The sleeper awakens at ${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}.\n`);
        break;
      }
      return 0;
    }
    case T.Mirror:
      g.say(0x91f6); // "\nNo response!\n"
      return 0;
    default:
      return talkToNpc(g, npc);
  }
}
