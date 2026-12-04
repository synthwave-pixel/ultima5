import { describe, expect, it } from 'vitest';
import { actor } from '../src/game/actors.ts';
import { arenaFight, attackCombat } from '../src/game/combat.ts';
import { attackInDungeon } from '../src/game/dungeon.ts';
import type { Game } from '../src/game/game.ts';
import { K } from '../src/game/io.ts';
import { gameplayLines } from '../src/game/menu.ts';
import { enterWorld, outdoorsLoop } from '../src/game/outdoors.ts';
import { judged, mayFightQuickly, partyOf, quickFight } from '../src/game/quickFights.ts';
import { journeyOnward } from '../src/game/run.ts';
import { Status } from '../src/game/save.ts';
import { DEFAULTS, loadOptions, normaliseOptions, saveOptions } from '../src/game/settings.ts';
import { T } from '../src/game/tiles.ts';
import { enterTown } from '../src/game/town.ts';
import { serialize } from '../src/game/ultima5Saves.ts';
import { setTileAt } from '../src/game/world.ts';
import { keys, newGame } from './helpers.ts';

type Made = ReturnType<typeof newGame>;

/** A creature's tile by its name in the game's table (DATA.OVL 0x18b6): GIANT RATS, DRAGONS. */
const tileOf = (g: Game, name: RegExp): number => 0x40 + g.data.table(0x18b6, 0x30).findIndex((n) => name.test(n)) * 4;

/** The party at the end of a game: three of them, level 8, well armed and armoured, whole. */
function strong(g: Game): void {
  const s = g.s;
  s.partySize = 3;
  const kit = [
    [0x03, 0x0f, 0x29, 0x08, 0xff, 0xff], // spiked helm, mystic armour, mystic sword, jewel shield
    [0x03, 0x0e, 0x26, 0x05, 0xff, 0xff], // plate, magic axe, large shield
    [0x02, 0x0e, 0x25, 0x07, 0xff, 0xff], // plate, silver sword, magic shield
  ];
  for (let m = 0; m < 3; m++) {
    Object.assign(s.members[m], { str: 30, dex: 30, int: 25, level: 8, maxHp: 240, hp: 240, status: Status.Good });
    s.members[m].equips.set(kit[m]);
  }
}

/** The Avatar alone, and frail. */
function weak(g: Game): void {
  const s = g.s;
  s.partySize = 1;
  Object.assign(s.members[0], { level: 1, maxHp: 20, hp: 20, status: Status.Good });
}

/** Out in Britannia on grass, nothing about but a creature of `tile` to the east. */
function outdoors(made: Made, tile: number): Made {
  const { g } = made;
  journeyOnward(g);
  Object.assign(g.s, { mapId: 0, level: 0, x: 86, y: 110, partyTile: 0x1c });
  enterWorld(g);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setTileAt(g, 86 + dx, 110 + dy, T.Grass);
  for (let i = 1; i < 0x20; i++) actor(g, i).tile = actor(g, i).anim = 0;
  Object.assign(actor(g, 1), { tile, anim: tile, x: 87, y: 110, z: 0, b5: 0 });
  return made;
}

/**
 * Keys at the world's prompt, played until they run out; returns the prompts the game asked a key at once the keys
 * ran out (the first is where play stood: 'combat', a fight begun; 'outdoors', back on the map).
 */
async function play(made: Made, ...ks: (number | string)[]): Promise<string[]> {
  const { g, p } = made;
  const prompts: string[] = [];
  p.keys.push(...keys(...ks));
  p.next = () => {
    prompts.push(g.commandPrompt);
    return undefined;
  };
  await outdoorsLoop(g).catch((e: Error) => {
    if (!e.message.includes('ran out')) throw e;
  });
  return prompts;
}

/** `fight` begun, played until the game first asks a key: the prompt it asks at ('combat', the combat screen). */
async function fightAt(made: Made, fight: () => Promise<unknown>): Promise<string> {
  const { g, p } = made;
  let at: string | null = null;
  p.next = () => {
    at ??= g.commandPrompt;
    return undefined;
  };
  await fight().catch((e: Error) => {
    if (!e.message.includes('ran out')) throw e;
  });
  return at ?? '';
}

/** The saved game, as a comparison wants it (no time of writing). */
const saved = (g: Game) => ({ ...serialize(g), written: 0 });

describe('the Quick fights setting', () => {
  it('is On by default, and an older settings file without it is On', () => {
    expect(DEFAULTS.quickFights).toBe(true);
    expect('quickFights' in normaliseOptions({ autoAim: true })).toBe(false);
    expect({ ...DEFAULTS, ...normaliseOptions({ autoAim: true }) }.quickFights).toBe(true);
    expect('quickFights' in normaliseOptions({ quickFights: 'yes' as unknown as boolean })).toBe(false);
  });

  it('is on the Gameplay page after Max input, with its note, and turns On and Off', async () => {
    const { g } = newGame();
    const lines = gameplayLines(g);
    const labels = lines.map((l) => l.label);
    const at = labels.indexOf('Quick fights: On');
    expect(at).toBe(labels.findIndex((l) => l.startsWith('Max input')) + 1);
    expect(lines[at].note).toMatch(/weak wandering monsters/i);
    await lines[at].act!();
    expect(g.options.quickFights).toBe(false);
    expect(gameplayLines(g)[at].label).toBe('Quick fights: Off');
  });

  it('is saved and loaded', () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    try {
      expect(loadOptions().quickFights).toBe(true);
      saveOptions({ ...loadOptions(), quickFights: false });
      expect(loadOptions().quickFights).toBe(false);
    } finally {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});

describe('a quick fight', () => {
  it('resolves a weak wandering monster walked into, with no combat screen: gone, XP earned, said', async () => {
    const made = outdoors(newGame(3), 0);
    const { g, p } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    const xp = [0, 1, 2].map((m) => g.s.members[m].exp);
    const prompts = await play(made, K.Right);
    expect(prompts[0]).toBe('outdoors');
    expect(prompts).not.toContain('combat');
    expect(actor(g, 1).tile).toBe(0);
    expect(g.s.mapId).toBe(0);
    expect([g.s.x, g.s.y]).toEqual([86, 110]);
    expect([0, 1, 2].some((m) => g.s.members[m].exp > xp[m])).toBe(true);
    expect(p.log).toMatch(/Quick fight:\s+\d+\s+giant\s+rats?\./i);
    expect(p.log).toMatch(/XP/);
  });

  it('resolves one that attacks the party', async () => {
    const made = outdoors(newGame(4), 0);
    const { g, p } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    p.next = () => {
      if (g.commandPrompt === 'combat') throw new Error('the combat screen');
      return undefined;
    };
    await attackCombat(g, 1, true);
    expect(p.log).toMatch(/Quick fight/);
    expect(actor(g, 1).tile).toBe(0);
  });

  it('leaves the real game untouched where a member would die or fall below a quarter of their hit points', async () => {
    const made = outdoors(newGame(5), 0);
    const { g } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /DRAGONS/);
    weak(g);
    const before = saved(g);
    expect(await quickFight(g, (h) => arenaFight(h, 2, 1))).toBe(false);
    expect(saved(g)).toEqual(before);
    expect(made.p.log).not.toMatch(/Quick fight/);
  });

  it('begins the fight as ever where the trial is turned down', async () => {
    const made = outdoors(newGame(5), 0);
    const { g } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /DRAGONS/);
    weak(g);
    expect(await play(made, K.Right)).toContain('combat');
    expect(made.p.log).not.toMatch(/Quick fight/);
  });

  it('is not turned down for poison', async () => {
    const made = outdoors(newGame(6), 0);
    const { g, p } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    g.s.members[1].status = Status.Poisoned;
    const prompts = await play(made, K.Right);
    expect(prompts).not.toContain('combat');
    expect(p.log).toMatch(/Quick fight/);
    expect(g.s.members[1].status).toBe(Status.Poisoned);
  });

  it('is never made of a fight the player chose with Attack', async () => {
    const made = outdoors(newGame(3), 0);
    const { g, p } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    expect((await play(made, 'A', K.Right))[0]).toBe('combat');
    expect(p.log).not.toMatch(/Quick fight/);
  });

  it('is never made with the setting Off', async () => {
    const made = outdoors(newGame(3), 0);
    const { g, p } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    g.options.quickFights = false;
    expect((await play(made, K.Right))[0]).toBe('combat');
    expect(p.log).not.toMatch(/Quick fight/);
  });

  it('is never made at sea, aboard a ship', async () => {
    const made = outdoors(newGame(3), 0);
    const { g, p } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    g.s.partyTile = 0x20; // a frigate
    expect(await fightAt(made, () => attackCombat(g, 1, true))).toBe('combat');
    expect(p.log).not.toMatch(/Quick fight/);
  });

  it('is never made in a towne', async () => {
    const made = newGame(3);
    const { g, p } = made;
    journeyOnward(g);
    await enterTown(g, true);
    strong(g);
    const s = g.s;
    Object.assign(actor(g, 1), { tile: tileOf(g, /GIANT RATS/), anim: tileOf(g, /GIANT RATS/), x: s.x + 1, y: s.y, z: s.level });
    expect(mayFightQuickly(g)).toBe(false);
    expect(await fightAt(made, () => attackCombat(g, 1, true))).toBe('combat');
    expect(p.log).not.toMatch(/Quick fight/);
  });

  const dungeon = (made: Made): void => {
    const { g } = made;
    journeyOnward(g);
    g.s.dungeon.fill(0x00); // open floor all round
    Object.assign(g.s, { mapId: 0x21, level: 0, x: 1, y: 1, facing: 1, d6602: 5, d58a7: 0xff });
    const rats = tileOf(g, /GIANT RATS/);
    Object.assign(actor(g, 1), { tile: rats, anim: rats, x: 2, y: 1, z: 0, b5: (rats - 0x40) >> 2 }); // ahead to the east
  };

  it('resolves a dungeon corridor fight walked into, but never a dungeon room', async () => {
    const made = newGame(3);
    const { g, p } = made;
    dungeon(made);
    strong(g);
    p.next = () => {
      if (g.commandPrompt === 'combat') throw new Error('the combat screen');
      return undefined;
    };
    await attackInDungeon(g, true);
    expect(p.log).toMatch(/Quick fight/);
    expect(g.s.mapId).toBe(0x21);
    g.s.combatFlags = 0x82; // a room's fight
    expect(mayFightQuickly(g)).toBe(false);
  });

  it('is never made of a corridor fight the player chose with Attack', async () => {
    const made = newGame(3);
    const { g, p } = made;
    dungeon(made);
    strong(g);
    expect(await fightAt(made, () => attackInDungeon(g))).toBe('combat');
    expect(p.log).not.toMatch(/Quick fight/);
  });

  it('never hangs: a trial past its bound is turned down, the real game untouched', async () => {
    const made = outdoors(newGame(3), 0);
    const { g } = made;
    actor(g, 1).tile = actor(g, 1).anim = tileOf(g, /GIANT RATS/);
    strong(g);
    const before = saved(g);
    expect(await quickFight(g, (h) => arenaFight(h, 2, 1), 5)).toBe(false);
    expect(saved(g)).toEqual(before);
  });
});

/** What a trial is judged by (quickFights.ts judged): a won field, nobody fallen, nobody newly brought low. */
describe('a quick fight judged', () => {
  /** A field won, the strong party on it, nothing else. */
  const won = (): Game => {
    const { g } = newGame();
    journeyOnward(g);
    strong(g);
    for (const c of g.combat) c.flags = 0;
    g.s.battleWon = 1;
    return g;
  };

  it('takes a fight won though a foe ran from it', () => {
    const g = won();
    const before = partyOf(g);
    g.foesEscaped = 1;
    expect(judged(g, before)).toBeNull();
  });

  it('refuses a fight that brought a member below a quarter of their hit points', () => {
    const g = won();
    const before = partyOf(g);
    g.s.members[1].hp = 50;
    expect(judged(g, before)).toBe('a member badly hurt');
  });

  it('does not hold a member already below a quarter against the fight, if it cost them nothing', () => {
    const g = won();
    g.s.members[1].hp = 30;
    const before = partyOf(g);
    expect(judged(g, before)).toBeNull();
    g.s.members[1].hp = 25; // hurt further in it: refused
    expect(judged(g, before)).toBe('a member badly hurt');
  });
});
