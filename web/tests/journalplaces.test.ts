import { describe, expect, it } from 'vitest';
import { journalTop } from '../src/game/journal.ts';
import { clueHeard, heardLines, isClue, placeClues } from '../src/game/placeClues.ts';
import { newGame } from './helpers.ts';

type G = ReturnType<typeof newGame>['g'];

/** A journal line's name, without the count or the state set against its right edge. */
const thing = (label: string): string =>
  label
    .replace(/\s{2,}\S+$/, '')
    .replace(/\s+\d+(\/\d+)?$/, '')
    .trimEnd();
const part = (g: G, name: string) => journalTop(g).find((l) => thing(l.label) === name)!;
const kind = (g: G, name: string) => part(g, 'Places').open!.lines.find((l) => thing(l.label) === name)!;
/** Britain's line, under Townes. */
const britain = (g: G) => kind(g, 'Townes').open!.lines[1];

/**
 * The journal's Places (the port's, after the ultima3 port's Towns): every settlement by kind, a mystery till found or
 * named, then its clues heard of all - the clues read from its townsfolk's talk (placeClues.ts).
 */
describe("the journal's places", () => {
  it('finds the clues each settlement holds in its own talk, each a line that bears on the quest', () => {
    const { g } = newGame();
    const all = placeClues(g);
    expect([...all.keys()]).toEqual(Array.from({ length: 32 }, (_, i) => i + 1));
    const here = all.get(2)!; // Britain
    expect(here.length).toBeGreaterThan(3);
    expect(here.some((c) => c.who === 'Greyson' && /Mantra of Compassion/i.test(c.text))).toBe(true);
    expect(here.some((c) => c.who === 'Annon' && /Word/.test(c.text))).toBe(true);
    // A question asks, and is not counted: only what is told.
    for (const c of [...all.values()].flat()) expect(c.text).not.toMatch(/\?$/);
  });

  it("takes the realm's money, \"gold crowns\", for no crown: Yew's twelve clues, not Jerone's fine", () => {
    const { g } = newGame();
    expect(isClue(g, 'It is going to cost me 500 gold crowns!')).toBe(false);
    expect(isClue(g, "Blackthorn himself has taken Lord British's crown!")).toBe(true);
    const yew = placeClues(g).get(4) ?? [];
    expect(yew).toHaveLength(11); // Jaana's two near-identical lines one clue (#82) // with Chamfort's password and Jaana's work for the Resistance, told in a question's place (#67)
    expect(yew.filter((c) => c.who === 'Chamfort' || c.who === 'Jaana').some((c) => /DAWN/.test(c.text))).toBe(true);
    expect(yew.some((c) => /gold crowns/i.test(c.text))).toBe(false);
  });

  it('keeps a place a mystery till it is seen or named, then names it, then counts its clues once been in', () => {
    const { g } = newGame();
    expect(part(g, 'Places').label).toBe('Places           0/32');
    expect(britain(g).label).toBe('Mystery...           ');
    const at = g.data.locations[1];
    g.fog.mark(false, at.x, at.y); // seen, not named: as the map calls it
    expect(britain(g).label).toBe('Towne?           seen');
    g.fog.named.add('place:2'); // named in someone's hearing
    expect(britain(g).label).toBe('Britain          seen');
    g.fog.place(2, 0); // been in
    const all = placeClues(g).get(2)!.length;
    expect(britain(g).label).toBe(`Britain${`0/${all}`.padStart(14)}`);
    expect(britain(g).about).toBe(`Entered. 0 of its ${all} clues heard.`);
    expect(britain(g).hint).toMatch(/^A towne, .* of /);
  });

  it('counts a clue heard when its line is spoken, and a clue noted before they were kept, by its words', () => {
    const { g } = newGame();
    g.fog.named.add('place:2');
    g.fog.place(2, 0);
    g.s.mapId = 2;
    const clues = placeClues(g).get(2)!;
    const [file, talk] = clues[0].id.split('@')[0].split(':');
    heardLines(g, `${file}:${talk}:`, [clues[0].start]);
    expect(britain(g).label).toMatch(new RegExp(`1/${clues.length}$`));
    // An older save's clue: its words kept in the journal there, nothing more.
    const greyson = clues.find((c) => c.who === 'Greyson' && /Mantra of Compassion/i.test(c.text))!;
    g.notes.push({ who: 'Greyson', where: 'Britain', text: greyson.text, date: '4-5-139' });
    expect(britain(g).label).toMatch(new RegExp(`2/${clues.length}$`));
    expect(britain(g).read?.some((r) => r.text === greyson.text)).toBe(true);
    expect(britain(g).read?.at(-1)?.text).toBe(`${clues.length - 2} more to hear.`);
  });

  it('names on Y who still has a clue to tell, and no one once all are heard (discussions #82, #86)', () => {
    const { g } = newGame();
    g.fog.named.add('place:2');
    g.fog.place(2, 0);
    g.s.mapId = 2;
    const clues = placeClues(g).get(2)!;
    const speakers = [...new Set(clues.map((c) => c.who))];
    expect(britain(g).hint).toMatch(new RegExp(`Still to hear from: ${speakers.join(', ')}\\.$`));
    // Greyson's clues all heard: he is no longer named.
    for (const c of clues.filter((c) => c.who === 'Greyson')) {
      const [file, talk] = c.id.split('@')[0].split(':');
      heardLines(g, `${file}:${talk}:`, [c.start]);
    }
    expect(britain(g).hint).not.toMatch(/Greyson/);
    expect(britain(g).hint).toMatch(/Still to hear from: .*Annon/);
    for (const c of clues) {
      const [file, talk] = c.id.split('@')[0].split(':');
      heardLines(g, `${file}:${talk}:`, [c.start]);
    }
    expect(britain(g).hint).not.toMatch(/Still to hear/);
  });

  it("counts Jaana's two near-identical lines as one clue, heard by either (discussion #82)", () => {
    const { g } = newGame();
    const jaana = (placeClues(g).get(4) ?? []).filter((c) => c.who === 'Jaana');
    expect(jaana).toHaveLength(1);
    expect(jaana[0].same).toHaveLength(1);
    // Her Job line heard (the one merged in): the clue is heard.
    const [file, talk, at] = jaana[0].same![0].id.split(/[:@]/);
    g.s.mapId = 4;
    heardLines(g, `${file}:${talk}:`, [Number(at)]);
    expect(clueHeard(g, jaana[0], [])).toBe(true);
  });

  it('fits every line in the width, named or not', () => {
    const { g } = newGame();
    for (let id = 1; id <= 32; id++) {
      g.fog.named.add(`place:${id}`);
      g.fog.place(id, 0);
    }
    for (const k of part(g, 'Places').open!.lines) {
      expect(k.label.length).toBe(21);
      for (const l of k.open!.lines) {
        expect(l.label.length, l.label).toBe(21);
        expect(l.label).toMatch(/\S\s+\S+$/); // the name and its count apart
        expect(l.hint.length).toBeGreaterThan(10);
      }
    }
  });

  it('finds Ararat in the Underworld, not in the forest above it', () => {
    const { g } = newGame();
    const ararat = () => kind(g, 'Keeps').open!.lines[0];
    const at = g.data.locations[24];
    g.fog.mark(false, at.x, at.y); // the forest south-west of Yew, on the surface: no keep there
    expect(ararat().label).toBe('Mystery...           ');
    expect(ararat().hint).toBe('A keep, on an isle in the Underworld: a ship is needed.');
    g.fog.mark(true, at.x, at.y); // its door, seen below
    expect(ararat().label).toBe('Keep?            seen');
    // The others are on the surface, and said by the townes there.
    expect(kind(g, 'Keeps').open!.lines[6].hint).toBe('A keep, west of Yew.'); // Empath Abbey
  });

  it('keeps a dungeon a mystery till found, named or its Word heard', () => {
    const { g } = newGame();
    const dungeon = () => part(g, 'Dungeons unsealed').open!.lines[1]; // Despise
    expect(dungeon().label).toBe('Mystery...           ');
    g.fog.named.add('place:34');
    expect(dungeon().label).toBe('Despise              ');
  });
});

describe("the journal's cards' titles", () => {
  it('fit the panel border, every place and every piece of equipment', async () => {
    const { cardTitle } = await import('../src/game/journalScreen.ts');
    expect(cardTitle('Shrines')).toBe('Shrines:');
    expect(cardTitle("Buccaneer's Den")).toBe("Buccaneer's:");
    expect(cardTitle('Sandalwood box')).toBe('Sandalwood:');
    const { g } = newGame();
    for (let id = 1; id <= 32; id++) {
      g.fog.named.add(`place:${id}`);
      g.fog.place(id, 0);
    }
    const lines = journalTop(g).flatMap((l) => [l, ...(l.open?.lines ?? []).flatMap((k) => [k, ...(k.open?.lines ?? [])])]);
    for (const l of lines) {
      const title = cardTitle(l.card ?? l.open?.title ?? thing(l.label));
      expect(title.length, l.label).toBeLessThanOrEqual(13);
    }
  });
});
