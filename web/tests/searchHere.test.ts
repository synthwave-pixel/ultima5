import { describe, expect, it } from 'vitest';
import { actor } from '../src/game/actors.ts';
import { K, Pad } from '../src/game/io.ts';
import { searchCommand } from '../src/game/items.ts';
import { commandMenu } from '../src/game/offers.ts';
import { enterWorld } from '../src/game/outdoors.ts';
import { journeyOnward } from '../src/game/run.ts';
import { itemsHere, placeItem } from '../src/game/objectStores.ts';
import { searchOffer } from '../src/game/targets.ts';
import { newGame } from './helpers.ts';

type Made = ReturnType<typeof newGame>;

/** The Glass Sword's square: grass ringed by the Serpent's Spine (the hidden things' table, entry 0xf). */
const SWORD = { x: 64, y: 80 };
const GLASS_SWORD = 0x27;

/** The party out in Britannia at (x, y), on a controller, the Avatar acting, no creature about. */
const standingAt = (x: number, y: number): Made => {
  const made = newGame();
  const { g } = made;
  journeyOnward(g);
  g.options.input = 'controller';
  Object.assign(g.s, { mapId: 0, level: 0, x, y, hour: 12, minute: 0, activeMember: 0 });
  enterWorld(g);
  for (let i = 1; i < 0x20; i++) actor(g, i).tile = actor(g, i).anim = 0;
  g.s.equipment[GLASS_SWORD] = 0;
  for (const m of g.s.members) m.hp = m.maxHp; // whole: no heal leading the menu
  g.commandPrompt = 'outdoors'; // as the world's loop has it at its prompt
  return made;
};

/** Search, the keys pressed as it asks; returns what it printed and how many keys it asked for. */
const search = async (made: Made, ...keys: number[]): Promise<{ said: string; asked: number }> => {
  const { g, p } = made;
  const from = p.log.length;
  let asked = 0;
  p.next = () => {
    asked++;
    return keys.shift();
  };
  await searchCommand(g).catch((e: Error) => {
    if (!e.message.includes('ran out')) throw e;
  });
  return { said: p.log.slice(from), asked };
};

const swordFound = (made: Made): boolean => itemsHere(made.g).some((it) => it.x === SWORD.x && it.y === SWORD.y);

describe('Search where the party stands', () => {
  it('searches the square underfoot at once, with no way asked, where something is hidden there', async () => {
    const made = standingAt(SWORD.x, SWORD.y);
    const { said, asked } = await search(made);
    expect(asked).toBe(0);
    expect(said).toMatch(/Here/);
    expect(said).not.toMatch(/nothing of note/);
    expect(swordFound(made)).toBe(true);
  });

  it('asks the way, or here, where nothing is underfoot: A searches the square the party stands on', async () => {
    const made = standingAt(86, 110); // by Lord British's castle: nothing hidden underfoot or beside
    const { said, asked } = await search(made, Pad.A);
    expect(asked).toBe(1);
    expect(said).toMatch(/Here/);
    expect(said).toMatch(/nothing of note/);
  });

  it('searches beside the party with the d-pad, as ever', async () => {
    const made = standingAt(SWORD.x + 1, SWORD.y); // the peak east of the sword
    const { said } = await search(made, K.Left);
    expect(said).toMatch(/West/);
    expect(swordFound(made)).toBe(true);
  });

  it('searches nothing when B is pressed at the way', async () => {
    const made = standingAt(SWORD.x + 1, SWORD.y);
    const { said } = await search(made, Pad.B);
    expect(said).not.toMatch(/find|nothing of note/);
    expect(swordFound(made)).toBe(false);
  });
});

describe('Search underfoot gives way to the way asked', () => {
  it('searches the way bumped, not underfoot, when a press bumped a square to search it', async () => {
    const made = standingAt(SWORD.x, SWORD.y);
    made.g.bumpDir = K.Right;
    const { said, asked } = await search(made);
    expect(asked).toBe(0);
    expect(said).toMatch(/East/);
    expect(swordFound(made)).toBe(false);
  });

  it('asks the way when a body lies underfoot and something is hidden beside', async () => {
    const made = standingAt(SWORD.x + 1, SWORD.y); // the peak east of the sword
    const { g } = made;
    placeItem(g, { tile: 0x1f, x: g.s.x, y: g.s.y, z: g.s.level, amount: 0, b6: 0, b7: 0, unique: false, hidden: -1 });
    const { said, asked } = await search(made, K.Left);
    expect(asked).toBe(1);
    expect(said).toMatch(/West/);
    expect(swordFound(made)).toBe(true);
  });
});

describe('Search offered', () => {
  it('is not in the command menu with nothing to find beside the party or underfoot', async () => {
    const made = standingAt(86, 110);
    const { g, p } = made;
    expect(searchOffer(g)).toBe('hide');
    let labels: string[] = [];
    p.next = () => {
      if (g.menuShown?.title === 'Commands' && labels.length === 0) labels = [...g.menuShown.labels];
      return Pad.B;
    };
    await commandMenu(g).catch(() => undefined);
    expect(labels).not.toContain('Search');
  });

  it('is offered where something is hidden underfoot, though nothing is beside', () => {
    const made = standingAt(SWORD.x, SWORD.y);
    expect(searchOffer(made.g)).toBe('show');
    made.g.s.equipment[GLASS_SWORD] = 1; // one held: the sword is not there again
    expect(searchOffer(made.g)).toBe('hide');
  });

  it('leads the menu where something is hidden underfoot', async () => {
    const made = standingAt(SWORD.x, SWORD.y);
    const { g, p } = made;
    let labels: string[] = [];
    p.next = () => {
      if (g.menuShown?.title === 'Commands' && labels.length === 0) labels = [...g.menuShown.labels];
      return Pad.B;
    };
    await commandMenu(g).catch(() => undefined);
    expect(labels[0]).toBe('Search');
  });
});
