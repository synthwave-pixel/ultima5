import { describe, expect, it } from 'vitest';
import type { Game } from '../src/game/game.ts';
import { journalTop, MYSTERY } from '../src/game/journal.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

const top = (g: Game, name: string) => journalTop(g).find((l) => l.label.startsWith(name))!;

/** What the journal counts as found: only what the party has seen, where it is (the reviewer's audit of #64-#67). */
describe('a shrine or dungeon found', () => {
  it("is not Doom from Britannia's square above its Underworld door", () => {
    const { g } = newGame();
    journeyOnward(g);
    const at = g.data.locations[0x27]; // Doom
    g.fog.mark(false, at.x, at.y); // the surface there, seen
    expect(top(g, 'Dungeons unsealed').open!.lines[7].label.trim()).toBe('Mystery...');
    expect(top(g, 'Dungeons unsealed').open!.lines[7].about).toBe(MYSTERY);
    g.fog.mark(true, at.x, at.y); // its door, in the Underworld
    expect(top(g, 'Dungeons unsealed').open!.lines[7].about).toBe('Found.');
  });

  it("is not the Shrine of Spirituality from the map's corner, where the game keeps no place for it", () => {
    const { g } = newGame();
    journeyOnward(g);
    expect([g.data.bytes(0x1f6e, 8)[6], g.data.bytes(0x1f76, 8)[6]]).toEqual([0, 0]);
    g.fog.mark(false, 0, 0);
    expect(top(g, 'Shrines').open!.lines[6].about).toBe(MYSTERY);
    g.s.questActive = 0x40; // knelt there: ordained
    expect(top(g, 'Shrines').open!.lines[6].about).toMatch(/^Found\./);
  });
});

/** What the party says is not what it hears: only the townsfolk's words are clues, or name the journal's mysteries. */
describe("the player's own words", () => {
  it('are no clue, however many words are typed', async () => {
    const { noteConversation } = await import('../src/game/journal.ts');
    const { g } = newGame();
    journeyOnward(g);
    g.s.mapId = 2;
    noteConversation(
      g,
      'You see a ragged beggar.\n\nYour interest?\n:the shadowlords\n\n"I cannot help thee with that."\n\nYour interest?\n:bye',
    );
    expect(g.notes).toEqual([]);
  });

  it('name no mystery: the Crown asked of is not the Crown heard of', async () => {
    const { heardOfThings } = await import('../src/game/journal.ts');
    const { g } = newGame();
    journeyOnward(g);
    heardOfThings(g, 'Your interest?\n:crown\n\n"I cannot help thee with that."\n\nYour interest?\n:the crown\n\n"Huh?"', 'Eb');
    expect(g.fog.named.has('item:crown')).toBe(false);
    heardOfThings(g, 'Your interest?\n:news\n\n"Blackthorn hath taken the crown!"', 'Eb');
    expect(g.fog.named.has('item:crown')).toBe(true);
  });
});

describe("the clues' topics", () => {
  it('keep their whole name beside a count of greyed of all', () => {
    const { g } = newGame();
    journeyOnward(g);
    for (let i = 0; i < 10; i++)
      g.notes.push({ who: `A${i}`, where: 'Britain', text: `The Underworld lies below, ${i}.`, date: '4-1-139' });
    for (let i = 0; i < 2; i++)
      g.notes.push({ who: `B${i}`, where: 'Britain', text: `The dungeon Doom is the last, ${i}.`, date: '4-1-139' });
    g.s.d58d0[7] = 1; // Doom unsealed: its two greyed
    const line = top(g, 'Clues heard').open!.lines.find((l) => l.label.startsWith('Underworld'))!;
    expect(line.label).toBe('Underworld/Doom 10/12');
  });
});

/** A place's clues still to be had (#67's counts): none of one who has joined the party or is dead, unheard. */
describe("a place's clues", () => {
  it('leave out those of one gone from it - joined the party or slain - that were never heard, and keep those that were', async () => {
    const { placeClues } = await import('../src/game/placeClues.ts');
    const { g } = newGame();
    journeyOnward(g);
    // A keep whose townsman says two clues (as Saduj, Johne and Mariah each did).
    const ids = [25, 26, 27, 28, 29, 30, 31, 32];
    const [id, who] = ids
      .flatMap((i) =>
        [
          ...new Set(
            placeClues(g)
              .get(i)!
              .map((c) => c.who),
          ),
        ].map((w) => [i, w] as const),
      )
      .find(
        ([i, w]) =>
          placeClues(g)
            .get(i)!
            .filter((c) => c.who === w).length === 2,
      )!;
    g.fog.place(id, 0);
    const count = (): string =>
      top(g, 'Places')
        .open!.lines.find((l) => l.label.startsWith('Keeps'))!
        .open!.lines[id - 25].label.trim()
        .split(/\s+/)
        .pop()!;
    const theirs = placeClues(g)
      .get(id)!
      .filter((c) => c.who === who);
    const all = placeClues(g).get(id)!.length;
    expect(count()).toBe(`0/${all}`);
    // One of theirs heard, then they are gone: that one stays counted, the other can never be heard.
    g.fog.named.add(`clue:${theirs[0].id}`);
    const npc = g.data.files.get('KEEP.NPC');
    const talk = Number(theirs[0].id.split(':')[1].split('@')[0]);
    const i = [...Array(32).keys()].find((n) => npc[((id - 1) & 7) * 0x240 + 0x220 + n] === talk)!;
    g.s.npcKilled[(id - 1) * 4 + (i >> 3)] |= 1 << (i & 7);
    expect(count()).toBe(`1/${all - 1}`);
  });
});

describe('a clue heard in a game saved before they were counted', () => {
  it('is found by its words in the paragraph the journal kept, though the line runs over several', async () => {
    const { clueHeard, placeClues } = await import('../src/game/placeClues.ts');
    const { g } = newGame();
    journeyOnward(g);
    const multi = [...placeClues(g).values()].flat().filter((c) => /"\s*"/.test(c.text) && /^[^"]{1,30}"/.test(c.text));
    expect(multi.length).toBeGreaterThan(0);
    for (const c of multi) {
      // The journal keeps each paragraph as its own note: the longest of this line's, alone.
      const para = c.text.split(/"\s*"/).reduce((a, b) => (b.length > a.length ? b : a));
      const note = { who: c.who, where: 'Somewhere', text: para, date: '4-1-139' };
      expect(clueHeard(g, c, [note]), `${c.who}: ${c.text}`).toBe(true);
    }
  });
});
