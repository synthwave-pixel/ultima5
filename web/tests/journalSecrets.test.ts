import { describe, expect, it } from 'vitest';
import type { Game } from '../src/game/game.ts';
import { K } from '../src/game/io.ts';
import { journalTop } from '../src/game/journal.ts';
import { SHRINE_HINTS } from '../src/game/journalHints.ts';
import { isClue, placeClues } from '../src/game/placeClues.ts';
import { stashWorldActors } from '../src/game/outdoors.ts';
import { journeyOnward } from '../src/game/run.ts';
import { talkToNpc } from '../src/game/talk.ts';
import { enterTown, loadLevel } from '../src/game/town.ts';
import { type FakePlatform, keys, newGame } from './helpers.ts';

const TLK = ['TOWNE.TLK', 'DWELLING.TLK', 'CASTLE.TLK', 'KEEP.TLK'];

/** A journal line's name, without the count or the state set against its right edge. */
const thing = (label: string): string =>
  label
    .replace(/\s{2,}\S+$/, '')
    .replace(/\s+\d+(\/\d+)?$/, '')
    .trimEnd();
const part = (g: Game, name: string) => journalTop(g).find((l) => thing(l.label) === name)!;

/** In settlement `place` at noon, beside the townsman `name`; their number in the place's roster. */
async function beside(place: string, name: string): Promise<{ g: Game; p: FakePlatform; npc: number }> {
  const { g, p } = newGame();
  const s = g.s;
  g.options.rules = 'classic';
  journeyOnward(g);
  stashWorldActors(g);
  const loc = g.data.locations.find((l) => l.name.toUpperCase() === place)!;
  Object.assign(s, { mapId: loc.id, level: 0, x: 15, y: 30, hour: 12 });
  await enterTown(g, true);
  const file = g.data.files.get(TLK[(s.mapId - 1) >> 3]);
  const count = file[0] | (file[1] << 8);
  let npc = -1;
  for (let i = 1; i < 32 && npc < 0; i++) {
    const talk = s.npcs[i].fa;
    if (s.npcTypes[i] === 0 || talk === 0 || talk >= 0x80) continue;
    for (let n = 0, at = 2; n < count; n++, at += 4) {
      if ((file[at] | (file[at + 1] << 8)) !== talk) continue;
      let word = '';
      for (let q = file[at + 2] | (file[at + 3] << 8); file[q] >= 0xa0; q++) word += String.fromCharCode(file[q] & 0x7f);
      if (word.replace(/[^A-Za-z' ]+$/, '').toUpperCase() === name) npc = i;
    }
  }
  const n = s.npcs[npc];
  Object.assign(s, { level: n.z, x: n.x, y: n.y + 1 });
  loadLevel(g, true);
  return { g, p, npc };
}

/** A conversation: each of `said` typed and entered, then goodbye. */
async function talk(g: Game, p: FakePlatform, npc: number, ...said: string[]): Promise<void> {
  p.keys.length = 0;
  p.keys.push(...said.flatMap((w) => keys(w, K.Enter)), ...keys('BYE', K.Enter), ...Array<number>(8).fill(K.Enter));
  await talkToNpc(g, npc);
}

/** A place's count on its Places line ("3/4"), and the clues kept there. */
function placeState(g: Game, kind: string, place: string): { count: string; notes: string[] } {
  const line = part(g, 'Places')
    .open!.lines.find((l) => thing(l.label) === kind)!
    .open!.lines.find((l) => thing(l.label) === place)!;
  return { count: line.label.trim().split(/\s+/).pop()!, notes: g.notes.filter((n) => n.where === place).map((n) => n.text) };
}

/**
 * The mantras and Words of Power told outright (#67): "SUMM is the chant that thou dost seek!" names neither a mantra
 * nor a shrine, but is the secret itself - a clue of its place, counted heard only once it is said, and kept.
 */
describe('a secret told', () => {
  it('is a clue: a mantra or a Word of Power, said outright or backwards as Goeth says it', () => {
    const { g } = newGame();
    expect(isClue(g, '"SUMM is the chant that thou dost seek!"')).toBe(true);
    expect(isClue(g, 'Drow of Rewop thou seeketh; remember AIPONI htod I.')).toBe(true);
    // Not a word that happens to look like one: Goeth's "Ah," is no mantra.
    expect(isClue(g, 'Ah, sey, coming kcab to me it is.')).toBe(false);
  });

  it("is among its place's clues: Gruman's, Wartow's and Goeth's", () => {
    const { g } = newGame();
    const said = (id: number, who: string): string[] => (placeClues(g).get(id) ?? []).filter((c) => c.who === who).map((c) => c.text);
    expect(said(6, 'Gruman').some((t) => /SUMM is the chant/.test(t))).toBe(true);
    expect(said(8, 'Wartow').some((t) => /LUM is the chant/.test(t))).toBe(true);
    expect(said(3, 'Goeth').some((t) => /AIPONI/.test(t))).toBe(true);
  });

  it("counts a question's reply to any other answer where it tells - Ava's - never a denial nor a word inside another", () => {
    const { g } = newGame();
    const said = (id: number, who: string): string[] => (placeClues(g).get(id) ?? []).filter((c) => c.who === who).map((c) => c.text);
    expect(said(23, 'Ava').some((t) => /Shard of Falsehood/.test(t))).toBe(true);
    expect(said(2, 'Greyson').some((t) => /know not/.test(t))).toBe(false);
    expect(said(30, 'Mariah').some((t) => /doomed/i.test(t))).toBe(false);
    expect(said(26, 'Dupre').some((t) => /doomed/i.test(t))).toBe(false);
    expect(isClue(g, 'Then we are doomed!')).toBe(false);
    expect(isClue(g, 'The dungeon Doom lies below.')).toBe(true);
    expect(isClue(g, 'Two shards are found.')).toBe(true);
  });

  it('counts what a question gone to only to say it tells, and never a question that asks', () => {
    const { g } = newGame();
    const said = (id: number, who: string): string[] => (placeClues(g).get(id) ?? []).filter((c) => c.who === who).map((c) => c.text);
    expect(said(4, 'Chamfort').some((t) => /password is DAWN/.test(t))).toBe(true);
    expect(said(4, 'Jaana').some((t) => /for the Resistance/.test(t))).toBe(true);
    expect(said(20, 'Thentis').some((t) => /by the well at midnight/.test(t))).toBe(true);
    expect(said(24, 'Bidney').some((t) => /Lord Michael/.test(t))).toBe(true);
    expect(said(26, 'Lady Tessa').some((t) => /Amulet/.test(t))).toBe(true);
    expect(said(28, 'Elistaria').some((t) => /wear this badge/.test(t))).toBe(true);
    for (const c of [...placeClues(g).values()].flat()) expect(c.text).not.toMatch(/\?["']?\s*$/);
  });

  it("Gruman's: still to hear while he will not tell it, heard and kept once he does", async () => {
    const { g, p, npc } = await beside('TRINSIC', 'GRUMAN');
    g.s.karma = 0; // not honourable enough: "If only thou seemed honorable..."
    await talk(g, p, npc, g.s.members[0].name, 'MANT', 'Y'); // his name asked first
    expect(p.log).toContain('If only');
    const before = placeState(g, 'Townes', 'Trinsic');
    expect(before.notes.some((t) => /SUMM/.test(t))).toBe(false);
    const [heard, all] = before.count.split('/').map(Number);
    expect(heard).toBeLessThan(all);
    g.s.karma = 99;
    await talk(g, p, npc, 'N', 'MANT', 'Y'); // met now: "Hath thy sword tasted blood?" first
    expect(p.log).toContain('SUMM');
    const after = placeState(g, 'Townes', 'Trinsic');
    expect(after.notes.some((t) => /SUMM is the chant/.test(t))).toBe(true);
    expect(Number(after.count.split('/')[0])).toBe(heard + 1);
  });

  it("Wartow's: kept once his questions are answered and the mantra given", async () => {
    const { g, p, npc } = await beside('NEW MAGINCIA', 'WARTOW');
    await talk(g, p, npc, 'WIS', 'BRITISH', 'N', '', 'Y'); // (a key for his pause before the mantra's question)
    expect(p.log).toContain('LUM');
    const after = placeState(g, 'Townes', 'New Magincia');
    expect(after.notes.some((t) => /LUM is the chant/.test(t))).toBe(true);
    const mantras = part(g, 'Clues heard').open!.lines.find((l) => thing(l.label) === 'Mantras');
    expect(mantras?.read?.some((r) => /LUM is the chant/.test(r.text))).toBe(true);
  });

  it("Goeth's backwards Word: under Words of Power once he remembers it, counted at Jhelom", async () => {
    const { g, p, npc } = await beside('JHELOM', 'GOETH');
    await talk(g, p, npc, 'DROW', 'DRAT');
    expect(p.log).toContain('AIPONI');
    const after = placeState(g, 'Townes', 'Jhelom');
    expect(after.notes.some((t) => /AIPONI/.test(t))).toBe(true);
    const [heard, all] = after.count.split('/').map(Number);
    expect(heard).toBeGreaterThan(0);
    expect(all).toBeGreaterThanOrEqual(heard);
    const words = part(g, 'Clues heard').open!.lines.find((l) => thing(l.label) === 'Words of Power');
    expect(words?.read?.some((r) => /AIPONI/.test(r.text))).toBe(true);
  });
});

/** The party's own words, typed in a real conversation: no clue, and no mystery named. */
describe('what the party asks', () => {
  it('is never kept as a clue nor names the Crown, however many words are typed', async () => {
    const { g, p, npc } = await beside('TRINSIC', 'GRUMAN');
    const notes = g.notes.length;
    await talk(g, p, npc, g.s.members[0].name, 'THE SHADOWLORDS', 'THE CROWN');
    expect(p.log.replace(/ /g, '')).toContain('THESHADOWLORDS'); // asked (the log spaces what is typed)
    expect(g.notes.slice(notes).filter((n) => /SHADOWLORD|CROWN/i.test(n.text))).toEqual([]);
    expect(g.fog.named.has('item:crown')).toBe(false);
  });
});

/**
 * The shrines' quests (#64): one line, Shrines, its quests done of eight, each shrine's line saying how its quest
 * stands - no Ordained line of its own, the same shrines again - and each one's hint what to do next.
 */
describe("the shrines' quests", () => {
  it('are on the Shrines line alone, each shrine with how its quest stands', () => {
    const { g } = newGame();
    journeyOnward(g);
    Object.assign(g.s, { questActive: 0b0000_0011, questDone: 0b0000_0110 }); // 0 ordained, 1 answered, 2 done
    expect(journalTop(g).some((l) => thing(l.label) === 'Ordained')).toBe(false);
    const shrines = part(g, 'Shrines');
    expect(shrines.label).toBe('Shrines           1/8');
    expect(shrines.open!.lines.slice(0, 4).map((l) => l.label)).toEqual([
      'Honesty      ordained',
      'Compassion   answered',
      'Valour           done',
      'Justice              ',
    ]);
  });

  it('hint what each quest wants next: the Codex once ordained, the shrine again once answered', () => {
    const { g } = newGame();
    journeyOnward(g);
    Object.assign(g.s, { questActive: 0b0000_0011, questDone: 0b0000_0110 });
    const hints = part(g, 'Shrines').open!.lines.map((l) => l.hint);
    expect(hints[0]).toMatch(/Codex/);
    expect(hints[0]).toMatch(/Isle of the Avatar/);
    expect(hints[1]).toMatch(/^The Codex has answered: return to this shrine\./);
    expect(hints[1]).toContain(SHRINE_HINTS[1]);
    expect(hints[2]).toBe(SHRINE_HINTS[2]); // done: where it is, as before it was begun
    expect(hints[3]).toBe(SHRINE_HINTS[3]);
  });
});

/** The shards (#65): which are held, which used on their Shadowlord, which still to find. */
describe('the shards', () => {
  it('lists each shard by its principle - held, used, or still lost - and counts those found', () => {
    const { g } = newGame();
    journeyOnward(g);
    g.s.shards[0] = 0xff; // Falsehood held
    g.s.shadowlords[1] = 0xff; // Hatred's lord slain with it: the shard spent
    const shards = part(g, 'Shards');
    expect(shards.label).toBe('Shards            2/3');
    expect(shards.open!.lines.map((l) => l.label)).toEqual(['Falsehood        held', 'Hatred           used', 'Mystery...           ']);
    expect(shards.open!.lines.map((l) => l.about)).toEqual([
      'The Shard of Falsehood. Held.',
      'The Shard of Hatred. Used on its Shadowlord.',
      'Not yet found.',
    ]);
  });
});

/**
 * A secret the party knows, and the clue that tells it: heard only when it is told - typing it (to Gruman, at a
 * shrine, at a dungeon's mouth) teaches the word but tells no clue - but in a game saved before secrets were clues,
 * where it was told and not kept, counted heard when the game is first loaded.
 */
describe('a secret known, and its clue', () => {
  const gruman = (g: Game) =>
    placeClues(g)
      .get(6)!
      .find((c) => /SUMM is the chant/.test(c.text))!;

  it('is not heard for the word typed, in a game of now', async () => {
    const { clueHeard } = await import('../src/game/placeClues.ts');
    const { g } = newGame();
    journeyOnward(g);
    g.words.learn(g, 'SUMM INFAMA');
    expect(clueHeard(g, gruman(g), [])).toBe(false);
  });

  it('is heard in a game saved before secrets were clues, once loaded, the word known', async () => {
    const { clueHeard } = await import('../src/game/placeClues.ts');
    const { parseSave, restore, serialize } = await import('../src/game/ultima5Saves.ts');
    const { g } = newGame();
    journeyOnward(g);
    g.words.learn(g, 'SUMM');
    const d = serialize(g);
    delete d.objects; // a save from before
    const { g: g2 } = newGame();
    restore(g2, parseSave(JSON.stringify(d)));
    expect(clueHeard(g2, gruman(g2), [])).toBe(true);
    // A save of now, the word typed and the clue never told: not heard.
    const { g: g3 } = newGame();
    restore(g3, parseSave(JSON.stringify(serialize(g))));
    expect(clueHeard(g3, gruman(g3), [])).toBe(false);
  });
});
