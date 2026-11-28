import { describe, expect, it } from 'vitest';
import { K } from '../src/game/io.ts';
import { journeyOnward } from '../src/game/run.ts';
import { stashWorldActors } from '../src/game/outdoors.ts';
import { enterTown, townLoop } from '../src/game/town.ts';
import { parseSave, restore, serialize } from '../src/game/ultima5Saves.ts';
import { keys, newGame } from './helpers.ts';
import { actor } from '../src/game/actors.ts';

/**
 * Someone found asleep: the log says when they wake, from their own day, so the party can Wait for them there and
 * then - and the journal is not cluttered with townsfolk's hours.
 */
describe('someone found asleep', () => {
  it('says in the log when they wake, and writes nothing in the journal', async () => {
    const { g, p } = newGame();
    journeyOnward(g);
    const s = g.s;
    stashWorldActors(g);
    Object.assign(s, { mapId: 7, level: 0, x: 15, y: 30, hour: 12 });
    await enterTown(g, true);
    // The sickly bard of New Magincia is abed at noon (up 17:00 to 19:00): stand south of him and talk north.
    const abed = actor(g, s.npcs[6].actor);
    Object.assign(s, { x: abed.x, y: abed.y + 1 });
    const notes = g.notes.length;
    p.keys.push(...keys('T', K.Up));
    await townLoop(g).catch((e: Error) => {
      if (!e.message.includes('ran out')) throw e;
    });
    expect(p.log).toContain('Zzzzzz');
    expect(p.log.replace(/\s+/g, ' ')).toContain('The sleeper awakens at 5 PM.');
    expect(p.log).not.toContain('Journal updated');
    expect(g.notes.length).toBe(notes);
  });

  it("leaves a saved game's sleeping hours out of the journal", () => {
    const { g } = newGame();
    g.notes.push(
      { who: 'Eb', where: 'Britain', text: 'Asleep. Up and about from 7:00 to 20:00.', date: '4-3-139' },
      { who: 'Greyson', where: 'Britain', text: 'The Mantra of Compassion is MU!', date: '4-3-139' },
    );
    const { g: g2 } = newGame();
    restore(g2, parseSave(JSON.stringify(serialize(g))));
    expect(g2.notes.map((n) => n.who)).toEqual(['Greyson']);
  });
});
