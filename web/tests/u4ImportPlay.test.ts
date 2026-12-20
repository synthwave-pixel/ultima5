import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { chooseCharacter, MAX_CHARACTERS, newCharacter } from '../src/game/characters.ts';
import type { Game } from '../src/game/game.ts';
import { Intro, withAnswer } from '../src/game/intro.ts';
import { K, Pad } from '../src/game/io.ts';
import { Save } from '../src/game/save.ts';
import { fromBase64 } from '../src/game/saveCodec.ts';
import { characters, localSave } from '../src/game/storage.ts';
import { importGame, importU4, type Transfer } from '../src/game/transfer.ts';
import { readU4Export, type U4Avatar } from '../src/game/u4Import.ts';
import { newGame } from './helpers.ts';

/**
 * An Ultima IV Avatar made anew in Ultima V (Manage Saves' Import Ultima IV Save; intro.ts createCharacter with
 * u4Import.ts): every question answered already as in Ultima IV, the gypsy's too, to keep with one press or change -
 * and what they learnt and played by in the game made, but nothing of their strength.
 */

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

const text = (name: string): string => readFileSync(new URL(`./u4saves/${name}.json`, import.meta.url), 'utf8');

type Made = { g: Game; avatar: U4Avatar; picked: number; saved: Save['members'][number] };

/**
 * `file`'s Avatar made with `keys`, in the look `options` set; `picked`, how often the gypsy's pairs were drawn at random
 * (none while the Ultima IV reading is kept to).
 */
async function make(file: string, keys: number[], options: Record<string, unknown> = { tileSet: 'original' }): Promise<Made> {
  const { g, p } = newGame();
  Object.assign(g.options, options);
  const avatar = readU4Export(text(file), (lo, hi) => g.random(lo, hi));
  p.keys.push(...keys);
  const intro = new Intro(g) as unknown as { createCharacter(u4: U4Avatar): Promise<boolean>; pickVirtue(): number };
  let picked = 0;
  const pick = intro.pickVirtue.bind(intro);
  intro.pickVirtue = () => (picked++, pick());
  expect(await intro.createCharacter(avatar)).toBe(true);
  return { g, avatar, picked, saved: new Save(fromBase64(localSave.read()!.save)).members[0] };
}

/** The stats Ultima V gives for these winners: INIT.GAM's Avatar, +2 a pick by its tables (0x5164, 0x516c, 0x5174). */
function statsFor(g: Game, winners: number[]): { int: number; dex: number; str: number } {
  const m = new Save(g.data.files.get('INIT.GAM')).members[0];
  const of = (at: number): number => winners.reduce((n, v) => n + g.data.bytes(at, 8)[v], 0);
  const str = m.str + of(0x5174);
  return { int: m.int + of(0x5164), dex: m.dex + of(0x516c), str: str <= 0x14 ? 0x14 : str };
}

/** Return through it all in the original look: the name, the address, the rules, the opening, seven answers, the verdict. */
const pressThrough = [K.Enter, K.Enter, K.Enter, K.Enter, ...Array<number>(7).fill(K.Enter), K.Enter];

describe('an Ultima IV Avatar made anew, every answer kept', () => {
  it("is named and addressed as in Ultima IV, and the gypsy's answers give Ultima V's stats for them", async () => {
    const { g, avatar, picked, saved } = await make('u5-02-jo', pressThrough);
    expect(saved.name).toBe('Jo');
    expect(saved.gender).toBe(0x0b);
    expect(picked).toBe(0); // every pair the reading's
    const want = statsFor(
      g,
      avatar.gypsy.asked.map((q) => q.won),
    );
    expect({ int: saved.int, dex: saved.dex, str: saved.str }).toEqual(want);
    expect(saved.mp).toBe(saved.int);
  });

  it('takes no strength, experience or level from Ultima IV: the end of the quest and its start, read alike, are alike', async () => {
    const late = await make('13-avatarhood', pressThrough);
    const early = await make('01-new-game', pressThrough);
    expect(late.avatar.gypsy.picks).toEqual(early.avatar.gypsy.picks);
    for (const k of ['int', 'dex', 'str', 'exp', 'level', 'hp', 'maxHp'] as const) expect(late.saved[k]).toBe(early.saved[k]);
    expect(String.fromCharCode(late.saved.cls)).toBe('A'); // the Avatar, as every Ultima V hero is
  });

  it("brings the look, the companions' looks, the rules and the game's settings", async () => {
    const { g } = await make('u5-02-jo', pressThrough);
    expect(g.appearance).toEqual({ figure: 7, skin: 1, hair: 2, main: 3, trim: 0 });
    expect(g.companionLooks.get('Dupre')).toEqual({ figure: 10, skin: 5, hair: 7, main: 1, trim: 15 });
    expect(g.options).toMatchObject({ rules: 'story', tiles: 'apple2', font: 'legible' });
    expect(g.options.input).toBe('letters'); // this device's
  });

  it('knows the mantras learnt and the shrines reached, but leaves Spirituality to be found', async () => {
    const { g } = await make('u5-04-bartholomew', pressThrough);
    const mantras = g.data.table(0x1f5e, 8).map((m) => m.trim());
    for (const m of mantras) expect(g.words.knows(m)).toBe(true);
    const [xs, ys] = [g.data.bytes(0x1f6e, 8), g.data.bytes(0x1f76, 8)];
    for (const v of [0, 1, 2, 3, 4, 5, 7]) {
      expect(g.fog.seen(false, xs[v], ys[v])).toBe(true);
      expect(g.fog.named.has(`shrine:${v}`)).toBe(true);
    }
    expect(g.fog.named.has('shrine:6')).toBe(false);
    expect(g.fog.seen(false, 0, 0)).toBe(false);
  });

  it('knows only the mantras learnt', async () => {
    const { g } = await make('u5-02-jo', pressThrough);
    expect(['ahm', 'ra', 'lum'].every((m) => g.words.knows(m))).toBe(true);
    expect(['mu', 'beh', 'cah', 'summ', 'om'].some((m) => g.words.knows(m))).toBe(false);
  });

  it('from an older save, gives the wins it kept, and so the same stats', async () => {
    const { g, avatar, picked, saved } = await make('u5-05-thessaly', pressThrough);
    expect(picked).toBe(0);
    const winners = avatar.gypsy.picks.flatMap((n, v) => Array<number>(n).fill(v));
    expect({ int: saved.int, dex: saved.dex, str: saved.str }).toEqual(statsFor(g, winners));
    expect(g.options.rules).toBe('story');
  });
});

describe('an Ultima IV Avatar made anew, answers changed', () => {
  it('lets a name cut to eight letters be changed', async () => {
    const { saved } = await make('u5-04-bartholomew', [K.Backspace, 0x77, ...pressThrough]);
    expect(saved.name).toBe('Bartholw');
  });

  it('lets the rules be changed, the rest of the settings kept', async () => {
    // Thine Adventure begins on Classic, Gwenllian's: up to Modern.
    const keys = [K.Enter, K.Enter, K.Up, ...pressThrough.slice(2)];
    const { g } = await make('u5-01-gwenllian', keys);
    expect(g.options.rules).toBe('modern');
    expect(g.options).toMatchObject({ tileSet: 'original', tiles: 'pc-ega', font: 'dos' });
  });

  it("draws the pairs as ever once an answer differs from Ultima IV's, and still makes the Avatar", async () => {
    const jo = readU4Export(text('u5-02-jo'), () => 0);
    const first = jo.gypsy.asked[0];
    const other = first.won === Math.min(first.a, first.b) ? 0x42 : 0x41; // the answer not given
    const keys = [K.Enter, K.Enter, K.Enter, K.Enter, other, ...Array<number>(6).fill(K.Enter), K.Enter];
    const { picked, saved } = await make('u5-02-jo', keys);
    expect(picked).toBe(12); // the six questions after, two virtues each
    expect(saved.name).toBe('Jo');
  });
});

describe("the gypsy's questions with an answer already chosen", () => {
  it('stands the Avatar at its bowl, its fire lit, for A to take (Remastered)', async () => {
    const lit: number[][] = [];
    const { g, p } = newGame();
    Object.assign(g.options, { tileSet: 'standard', tiles: 'pc-ega', input: 'controller' });
    Object.assign(p.fx, {
      choice: (_q: string, _l: string, _r: string, at: number) => {
        if (at === -1) lit.push([]);
        else lit[lit.length - 1].push(at);
        return true;
      },
      stage: () => {},
    });
    const avatar = readU4Export(text('u5-03-ravenna'), (lo, hi) => g.random(lo, hi));
    p.keys.push(Pad.A, Pad.A, Pad.A, K.Enter, ...Array<number>(7).fill(Pad.A), K.Enter);
    expect(await (new Intro(g) as unknown as { createCharacter(u4: U4Avatar): Promise<boolean> }).createCharacter(avatar)).toBe(true);
    // Each question lit at once on the side of Ravenna's answer: the left bowl for the lower virtue.
    const sides = avatar.gypsy.asked.map((q) => (q.won === Math.min(q.a, q.b) ? 0 : 1));
    expect(lit.map((l) => l[0])).toEqual(sides);
    const saved = new Save(fromBase64(localSave.read()!.save)).members[0];
    expect({ int: saved.int, dex: saved.dex, str: saved.str }).toEqual(
      statsFor(
        g,
        avatar.gypsy.asked.map((q) => q.won),
      ),
    );
  });

  it('says the chosen answer under the question in the original look, and A or B still answer', async () => {
    const { g, p } = newGame();
    Object.assign(g.options, { tileSet: 'original' });
    const said: string[] = [];
    const intro = new Intro(g) as unknown as { createCharacter(u4: U4Avatar): Promise<boolean>; proseText(t: string): void };
    const prose = intro.proseText.bind(intro);
    intro.proseText = (t: string) => (said.push(t), prose(t));
    const avatar = readU4Export(text('u5-02-jo'), (lo, hi) => g.random(lo, hi));
    p.keys.push(...pressThrough);
    expect(await intro.createCharacter(avatar)).toBe(true);
    const hints = said.filter((t) => t.includes('as in Ultima IV'));
    expect(hints).toHaveLength(7);
    const keys = avatar.gypsy.asked.map((q) => (q.won === Math.min(q.a, q.b) ? 'A' : 'B'));
    expect(hints.map((t) => /Return: ([AB])/.exec(t)![1])).toEqual(keys);
  });
});

describe("the original looks' hint of the answer chosen", () => {
  it("fits within the prose's box after every question the gypsy asks", () => {
    const { g } = newGame();
    const intro = new Intro(g) as unknown as { prose: Record<string, unknown> & { y: number }; proseText(t: string): void };
    const f = g.data.files.get('QUESTION.DAT');
    const words = (o: number): string => {
      let s = '';
      for (let i = o; f[i]; i++) s += String.fromCharCode(f[i]);
      return s;
    };
    for (let a = 0; a < 8; a++)
      for (let b = 0; b < 8; b++) {
        if (a === b) continue;
        // As dilemma lays it out: below the cards, the width of the screen.
        Object.assign(intro.prose, { x: 0, y: 0x98, left: [0, 0xaf], right: [0x140, 0x140], top: 200, bottom: 200 });
        intro.proseText(withAnswer(words(g.data.words(0x517c + a * 16, 8)[b]), 0x42));
        expect(intro.prose.y, `${a} ${b}`).toBeLessThan(0xc0); // its last line drawn (proseText draws none from 0xc0)
      }
  });
});

describe('Import Ultima IV Save', () => {
  function page(over: Partial<Transfer>): Transfer {
    return { copy: async () => {}, paste: async () => '', open: async () => '', ...over };
  }

  it('reads the Avatar from the clipboard', async () => {
    const { g, p } = newGame();
    g.hooks.transfer = page({ paste: async () => text('u5-07-ann-marie') });
    p.keys.push(K.Enter);
    expect((await importU4(g))?.name).toBe('Ann Mari');
  });

  it('says why an Ultima V game will not do', async () => {
    const { g, p } = newGame();
    g.hooks.transfer = page({ paste: async () => '{"game":"ultima5","version":3,"save":""}' });
    p.keys.push(K.Enter, K.Enter);
    expect(await importU4(g)).toBeNull();
    expect(p.log.replace(/\s+/g, '')).toContain('Thatwillnotdo:itisanUltimaVgame');
  });

  it('asks for no file where there is no room for another character', async () => {
    for (let i = 0; i < MAX_CHARACTERS; i++) {
      chooseCharacter(newCharacter());
      const made = newGame();
      made.g.s.members[0].name = `C${i}`;
      expect(localSave.write(made.g)).toBe(true);
    }
    expect(characters()).toHaveLength(MAX_CHARACTERS);
    const { g, p } = newGame();
    let asked = false;
    g.hooks.transfer = page({ paste: async () => ((asked = true), text('u5-02-jo')) });
    p.keys.push(K.Enter);
    expect(await importU4(g)).toBeNull();
    expect(asked).toBe(false);
    expect(p.log.replace(/\s+/g, '')).toContain(`${MAX_CHARACTERS}charactersarekept`);
  });

  it('is where the plain Import points an Ultima IV game', async () => {
    const { g, p } = newGame();
    g.hooks.transfer = page({ paste: async () => text('u5-02-jo') });
    p.keys.push(K.Enter, K.Enter);
    expect(await importGame(g)).toBe(false);
    expect(p.log.replace(/\s+/g, '')).toContain('ImportUltimaIVSave');
  });
});
