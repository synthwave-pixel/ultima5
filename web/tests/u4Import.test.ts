import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRADE_FIGURE } from '../src/game/figures.ts';
import {
  gameSettings,
  preferred,
  picksOf,
  readingFor,
  readingForClass,
  readU4Export,
  wholeReading,
  type Asked,
} from '../src/game/u4Import.ts';

/**
 * Ultima IV's exports read as the Avatar Ultima V takes in (u4Import.ts; issue #107). The saves are the Ultima IV port's
 * own, made for these tests (its showcase4/u5-import/ and four of showcase4/), and what each should give is its
 * docs/u4-showcase-import-tests.md, read from the files by that port's save reader.
 */

const text = (name: string): string => readFileSync(new URL(`./u4saves/${name}.json`, import.meta.url), 'utf8');

/** A small seeded generator, lo to hi inclusive. */
function seeded(seed = 7): (lo: number, hi: number) => number {
  let s = seed;
  return (lo, hi) => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return lo + (s % (hi - lo + 1));
  };
}

const read = (name: string, seed = 7): ReturnType<typeof readU4Export> => readU4Export(text(name), seeded(seed));

describe("an Ultima IV Avatar's name, address and look", () => {
  it.each([
    ['u5-01-gwenllian', 'Gwenllia', 0x0c],
    ['u5-02-jo', 'Jo', 0x0b],
    ['u5-03-ravenna', 'Ravenna', 0x0c],
    ['u5-04-bartholomew', 'Bartholo', 0x0b],
    ['u5-05-thessaly', 'Thessaly', 0x0c],
    ['u5-06-oswin', 'Oswin', 0x0b],
    ['u5-07-ann-marie', 'Ann Mari', 0x0c],
    ['u5-08-corwin', 'Corwin', 0x0b],
    ['01-new-game', 'Avatar', 0x0b],
  ])('%s is %s, addressed %i', (file, name, gender) => {
    const a = read(file);
    expect(a.name).toBe(name);
    expect(a.gender).toBe(gender);
  });

  it("keeps the Avatar's own look, and their companions' by name - a trade's figure, and an older look's, as such", () => {
    expect(read('u5-01-gwenllian').appearance).toEqual({ figure: 1, skin: 6, hair: 4, main: 9, trim: 13 });
    const jo = read('u5-02-jo');
    expect(jo.appearance).toEqual({ figure: 7, skin: 1, hair: 2, main: 3, trim: 0 });
    expect(jo.companions.get('Iolo')).toEqual({ figure: TRADE_FIGURE, skin: 2, hair: 5, main: 4, trim: 14 });
    expect(jo.companions.get('Dupre')).toEqual({ figure: 10, skin: 5, hair: 7, main: 1, trim: 15 });
    expect([...read('u5-04-bartholomew').companions.keys()].sort()).toEqual([
      'Dupre',
      'Geoffrey',
      'Iolo',
      'Jaana',
      'Julia',
      'Katrina',
      'Mariah',
      'Shamino',
    ]);
    const ann = read('u5-07-ann-marie');
    expect(ann.companions.get('Julia')).toEqual({ figure: 2, skin: 1, hair: 1, main: 2, trim: 3 });
    // Saved before the look format's mark (no v): their trade's figure, whatever it says, the colours kept.
    expect(ann.companions.get('Katrina')).toEqual({ figure: TRADE_FIGURE, skin: 5, hair: 6, main: 9, trim: 14 });
    expect(read('u5-03-ravenna').companions.size).toBe(0);
  });
});

describe('the mantras and shrines an Ultima IV Avatar learnt', () => {
  it.each([
    ['u5-01-gwenllian', [], []],
    ['u5-02-jo', [0, 2, 7], [0, 2]],
    ['u5-03-ravenna', [1, 6], [1, 6]],
    ['u5-04-bartholomew', [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]],
    ['05-shrine', [0, 1, 2, 3, 4, 5, 6, 7], []],
    ['13-avatarhood', [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]],
    ['18-spirituality', [0, 1, 2, 3, 4, 5, 6, 7], []],
  ])('%s: mantras %j, shrines %j', (file, mantras, shrines) => {
    const a = read(file);
    expect(a.mantras).toEqual(mantras);
    expect(a.shrines).toEqual(shrines); // Spirituality's among them; it is the game that has no square for it
  });
});

describe("the gypsy's answers an Ultima IV Avatar gave", () => {
  it.each([
    ['u5-01-gwenllian', 'asked', [1, 2, 3, 0, 0, 0, 1, 0]],
    ['u5-02-jo', 'asked', [1, 3, 0, 1, 0, 0, 2, 0]],
    ['u5-03-ravenna', 'asked', [2, 0, 1, 0, 1, 0, 3, 0]],
    ['u5-04-bartholomew', 'asked', [3, 0, 1, 1, 2, 0, 0, 0]],
    ['u5-05-thessaly', 'starts', [1, 0, 0, 1, 0, 3, 0, 2]],
    ['u5-07-ann-marie', 'asked', [0, 1, 0, 3, 1, 0, 0, 2]],
    ['u5-08-corwin', 'asked', [3, 0, 2, 0, 1, 1, 0, 0]],
    ['01-new-game', 'asked', [3, 1, 0, 2, 0, 0, 1, 0]],
    ['18-spirituality', 'asked', [2, 0, 1, 0, 0, 1, 3, 0]],
  ])('%s: from %s, picks %j', (file, from, picks) => {
    const { gypsy } = read(file);
    expect(gypsy.from).toBe(from);
    expect(gypsy.picks).toEqual(picks);
    expect(wholeReading(gypsy.asked)).toBe(true);
  });

  it('puts the questions in the order Ultima IV asked them, each with its answer', () => {
    expect(read('u5-01-gwenllian').gypsy.asked).toEqual([
      { a: 5, b: 6, won: 6 },
      { a: 0, b: 3, won: 0 },
      { a: 1, b: 7, won: 1 },
      { a: 2, b: 4, won: 2 },
      { a: 1, b: 6, won: 1 },
      { a: 0, b: 2, won: 2 },
      { a: 1, b: 2, won: 2 },
    ]);
  });

  it('from the wins alone (karma.starts), draws a reading that gives those wins, whatever the draw', () => {
    for (let seed = 1; seed < 60; seed++) {
      const { gypsy } = read('u5-05-thessaly', seed);
      expect(wholeReading(gypsy.asked)).toBe(true);
      expect(gypsy.picks).toEqual([1, 0, 0, 1, 0, 3, 0, 2]);
    }
  });

  it('from the class alone, has its virtue win every question it is in', () => {
    for (let seed = 1; seed < 60; seed++) {
      const { gypsy } = read('u5-06-oswin', seed);
      expect(gypsy.from).toBe('class');
      expect(wholeReading(gypsy.asked)).toBe(true);
      expect(gypsy.picks[4]).toBe(3); // tinker: Sacrifice
      expect(gypsy.asked[6].won).toBe(4);
    }
  });

  it('takes the wins, then the class, where an export has a damaged reading', () => {
    const file = JSON.parse(text('u5-02-jo')) as Record<string, unknown>;
    const broken = (asked: unknown): string => JSON.stringify({ ...file, gypsy: { asked } });
    const r = seeded();
    expect(readU4Export(broken([{ a: 0, b: 1, won: 2 }]), r).gypsy.from).toBe('starts');
    const noStarts = JSON.parse(broken('?')) as { karma: Record<string, unknown> };
    noStarts.karma.starts = [7.5, 0, 0, 0, 0, 0, 0, 0]; // the oldest kind: the class's virtue alone
    expect(readU4Export(JSON.stringify(noStarts), r).gypsy.from).toBe('class');
  });

  it("knows a reading as the gypsy's: four questions between all eight, two between their winners, one last", () => {
    const good: Asked[] = read('u5-02-jo').gypsy.asked;
    expect(wholeReading(good)).toBe(true);
    expect(wholeReading(good.slice(0, 6))).toBe(false);
    const swapped = good.map((q) => ({ ...q }));
    swapped[4] = { ...swapped[4], a: swapped[0].a === swapped[0].won ? swapped[0].b : swapped[0].a }; // a loser again
    expect(wholeReading(swapped)).toBe(false);
  });

  it('builds readings only for counts a reading can give', () => {
    expect(readingFor([3, 2, 1, 1, 0, 0, 0, 0], seeded())).not.toBeNull();
    expect(readingFor([0, 0, 3, 0, 0, 0, 0, 0], seeded())).toBeNull();
    expect(readingFor([2, 2, 1, 1, 1, 0, 0, 0], seeded())).toBeNull();
    expect(picksOf(readingForClass(7, seeded()))[7]).toBe(3);
  });

  it('chooses first, once the reading is left, the virtue it had winning more - the lower on a tie', () => {
    const picks = [1, 3, 0, 1, 0, 0, 2, 0];
    expect(preferred(picks, 1, 6)).toBe(1);
    expect(preferred(picks, 6, 0)).toBe(6);
    expect(preferred(picks, 4, 2)).toBe(2);
  });
});

describe('the settings an Ultima IV Avatar played by', () => {
  it("takes the game's own, Ultima V's words for them, and not Ultima IV's Ranged fights", () => {
    const s = read('u5-01-gwenllian').settings!;
    expect(s).toMatchObject({ rules: 'classic', tileSet: 'original', tiles: 'pc-ega', font: 'dos' });
    expect(s).not.toHaveProperty('ranged');
    expect(read('u5-02-jo').settings).toMatchObject({ rules: 'story', tiles: 'apple2', font: 'legible' });
    expect(read('u5-03-ravenna').settings).toMatchObject({ rules: 'modern', tiles: 'x68k', font: 'dyslexic' });
    expect(read('u5-04-bartholomew').settings).toMatchObject({ tiles: 'c64' });
  });

  it('takes the music and the effects chosen, and drops effects this build does not have', () => {
    expect(gameSettings({ soundChoice: 'upgrade', effectsChoice: 'classical' })).toEqual({
      soundChoice: 'upgrade',
      effectsChoice: 'classical',
    });
    expect(gameSettings({ soundChoice: 'upgrade', effectsChoice: 'kazoo' })).toEqual({ soundChoice: 'upgrade' });
  });

  it("leaves the device's own - input, volume and the like - where an older export carries them", () => {
    const s = read('01-new-game').settings!;
    expect(s).toMatchObject({ rules: 'modern', tiles: 'modern-pc', font: 'sixtyfour' });
    for (const key of ['input', 'keyboard', 'musicLevel', 'effectsLevel', 'batterySaver', 'maxInput', 'autoPause', 'snapTargets'])
      expect(s).not.toHaveProperty(key);
  });

  it('has none for a save from before settings were kept, and drops what will not do', () => {
    expect(read('u5-08-corwin').settings).toBeNull();
    expect(gameSettings({ tiles: 'atari-st', font: 'gothic', tileSet: 'neon', autoAim: 'yes', rules: 'hard' })).toEqual({});
  });
});

describe('what will not do', () => {
  const why = (t: string): string => {
    try {
      readU4Export(t, seeded());
    } catch (e) {
      return (e as Error).message;
    }
    return '';
  };

  it('refuses an Ultima V game, junk, another game and a newer Ultima IV, saying why', () => {
    expect(why('{"game":"ultima5","version":1,"save":""}')).toMatch(/Ultima V game: Import saved game/);
    expect(why('not json')).toBe('it is not a saved game');
    expect(why('{"game":"ultima3","version":1}')).toBe('it is not an Ultima IV saved game');
    const newer = JSON.stringify({ ...(JSON.parse(text('u5-02-jo')) as object), version: 99 });
    expect(why(newer)).toMatch(/newer Ultima IV/);
    expect(why('{"game":"ultima4","version":1,"save":"AAAA"}')).toBe('its Avatar cannot be read');
  });
});
