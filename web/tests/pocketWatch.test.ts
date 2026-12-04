import { describe, expect, it } from 'vitest';
import { clockText, drawVitals, showsTime } from '../src/game/frame.ts';
import { passTime } from '../src/game/time.ts';
import { K, Pad } from '../src/game/io.ts';
import { useCommand } from '../src/game/magic.ts';
import { commandMenu } from '../src/game/offers.ts';
import { parseSave, restore, serialize } from '../src/game/ultima5Saves.ts';
import { newGame } from './helpers.ts';

/** A party out of doors holding only the pocket watch, at 9:05 in the evening on 11-30-139. */
function withWatch(): ReturnType<typeof newGame> {
  const game = newGame();
  const s = game.g.s;
  s.mapId = 0;
  s.scrolls.fill(0);
  s.potions.fill(0);
  s.pocketWatch = 1;
  s.torches = 0; // (torches are in Use's list too)
  Object.assign(s, { hour: 21, minute: 5, month: 11, day: 30, year: 139 });
  return game;
}

/** Use, on a controller, picking the watch (the only thing held); returns what was printed. */
async function useWatch(game: ReturnType<typeof newGame>): Promise<string> {
  const { g, p } = game;
  g.options.input = 'controller';
  const from = p.log.length;
  let calls = 0;
  p.next = () => {
    if (++calls > 50) throw new Error(`looping: ${p.log.slice(-160)}`);
    return g.menuShown?.title === 'Items' ? Pad.A : Pad.B;
  };
  await useCommand(g);
  return p.log.slice(from);
}

describe('the pocket watch, worn', () => {
  it('is put on by Use, telling the time, and taken off by Use again', async () => {
    const game = withWatch();
    const on = await useWatch(game);
    expect(on).toMatch(/9:05 PM/);
    expect(on).toMatch(/Watch worn!/);
    expect(game.g.watchWorn).toBe(true);
    const off = await useWatch(game);
    expect(off).toMatch(/Removed!/);
    expect(game.g.watchWorn).toBe(false);
  });

  it('reads the time in the date place', () => {
    const { g } = withWatch();
    expect(clockText(g)).toBe('9:05 PM');
    Object.assign(g.s, { hour: 0, minute: 30 });
    expect(clockText(g)).toBe('12:30 AM');
    Object.assign(g.s, { hour: 12, minute: 0 });
    expect(clockText(g)).toBe('12:00 PM');
  });

  it('shows the date with no watch, whatever the menu bar is on', () => {
    const { g } = withWatch();
    g.s.pocketWatch = 0;
    g.watchWorn = true;
    expect(showsTime(g)).toBe(false);
    g.panelTime = true;
    expect(showsTime(g)).toBe(false);
  });

  it('shows the date with the watch held, the time with the bar on Use item', () => {
    const { g } = withWatch();
    expect(showsTime(g)).toBe(false);
    g.panelTime = true;
    expect(showsTime(g)).toBe(true);
  });

  it('shows the time with the watch worn, the date with the bar on Use item', () => {
    const { g } = withWatch();
    g.watchWorn = true;
    expect(showsTime(g)).toBe(true);
    g.panelTime = true;
    expect(showsTime(g)).toBe(false);
  });

  it('shows the time in the party panel in the 1988 interface, kept up as the minutes pass', () => {
    const { g, p } = withWatch();
    g.options.tileSet = 'original';
    g.watchWorn = true;
    drawVitals(g);
    expect(p.log).toContain('9:05 PM');
    passTime(g, 1);
    expect(p.log).toContain('9:06 PM');
    g.watchWorn = false;
    const from = p.log.length;
    drawVitals(g);
    expect(p.log.slice(from)).not.toContain('PM');
  });

  it('says in the Use list that it is worn', async () => {
    const { g, p } = withWatch();
    g.watchWorn = true;
    g.options.input = 'controller';
    let labels: string[] = [];
    p.next = () => {
      if (g.menuShown?.title === 'Items' && labels.length === 0) labels = [...g.menuShown.labels];
      return Pad.B;
    };
    await useCommand(g);
    expect(labels).toEqual(['Pocket Watch (worn)']);
  });

  it('is kept worn through a save', () => {
    const { g } = withWatch();
    g.watchWorn = true;
    const saved = JSON.stringify(serialize(g));
    const { g: h } = newGame();
    h.watchWorn = true;
    restore(h, parseSave(JSON.stringify({ ...JSON.parse(saved), watchWorn: undefined })));
    expect(h.watchWorn).toBe(false); // an older save: not worn
    restore(h, parseSave(saved));
    expect(h.watchWorn).toBe(true);
  });

  for (const held of [true, false]) {
    it(`swaps the date place while the command menu's bar is on Use item (${held ? 'watch held' : 'no watch'})`, async () => {
      const { g, p } = withWatch();
      g.options.input = 'controller';
      g.s.pocketWatch = held ? 1 : 0;
      g.s.potions[1] = 1; // something to use without the watch
      const seen: boolean[] = [];
      let calls = 0;
      p.next = () => {
        if (++calls > 80) throw new Error(`looping: ${p.log.slice(-160)}`);
        const m = g.menuShown;
        if (m?.title !== 'Commands') return K.Escape;
        const use = m.labels.indexOf('Use item');
        if (use < 0) throw new Error(`no Use item: ${m.labels.join(', ')}`);
        if (m.at !== use) return m.at < use ? K.Down : K.Up;
        seen.push(g.panelTime);
        return Pad.B;
      };
      await commandMenu(g).catch(() => undefined);
      expect(seen[0]).toBe(held);
      expect(g.panelTime).toBe(false); // put back as the menu closes
    });
  }
});
