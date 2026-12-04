/**
 * quickFights.ts
 *
 * Quick fights (the port's, Gameplay's Quick fights, off by default): an ordinary fight with wandering monsters - walked
 * into, or come at the party - out in Britannia or the Underworld, or in a dungeon's corridor, is played out at once,
 * unseen, where the party is strong enough that it would only be a chore. The whole game is copied into a second Game
 * of its own, on a platform with no screen, no sound and no time (Unseen), and there the fight is played by auto
 * combat as All plays it - the same rules, the same blows, Loot and Leave at its end - to the party leaving the field.
 * Its result is kept only where the party won whole: every foe down, none escaped and the field not fled, no member
 * fallen nor below a quarter of their hit points, auto combat never handing the fight back, and all within a bound of
 * keys so a fight going nowhere ends. Poison is no bar: many small creatures poison, and a cure is soon had. A
 * chest auto combat would not open is left, as the player can leave it.
 *
 * Kept, the copy's game becomes the real one - its time passed, its arrows spent, its XP and its loot - and the message
 * pane says what was fought, the XP, what Loot and Leave took (its own words, loot.ts), and the arrows, quarrels and
 * thrown arms used. Turned down, the copy is thrown away, nothing of it kept, and the fight begins on the combat screen
 * as it always has, with its own dice.
 *
 * Never a fight the player chose (Attack, the controller's or the letter's: Game.bumpFight tells a bump from it), a
 * scripted one (the trolls' toll, a Shadowlord, Doom's gate), one in a towne, castle or dwelling, a dungeon room, a
 * fight at sea, aboard ship or with pirates (combat.ts attackCombat: the callers pass `wandering`, and the field).
 */

import { ARROWS, QUARRELS, ammoHeld } from './ammo.ts';
import { actor } from './actors.ts';
import { autoMemory } from './autocombat.ts';
import { drawVitals, updateFrame } from './frame.ts';
import { CF, Game } from './game.ts';
import { setAsideTyped } from './input.ts';
import { K } from './io.ts';
import type { Draw, Effects, Platform, Sound } from './io.ts';
import { Save, Status } from './save.ts';
import { fieldWon } from './turn.ts';
import { tileAt } from './world.ts';
import { restore, serialize } from './ultima5Saves.ts';
import { Text } from '../ui/text.ts';

/**
 * How many waits (a key asked, a pause, a poll for keys) a trial may take before it is given up: far more than any fight
 * auto combat sees through, which hands back one going nowhere for fifteen rounds (autocombat.ts).
 */
export const QUICK_BOUND = 20_000;

/** A fight, played in the game given it: the real game's own, or a trial's copy. */
export type Fight = (g: Game) => Promise<void>;

/** A trial given up: the copy thrown away (quickFight). */
class GivenUp extends Error {}

/**
 * The platform a trial is played on (the port's): nothing drawn, nothing sounded, no time taken; no key ever pressed.
 * A key asked for is the field left (Escape) where the fight is won - a chest auto combat would not open left lying -
 * and anywhere else the trial is given up: the fight handed back, or a question only the player can answer.
 */
class Unseen implements Platform {
  readonly text: Text;
  game: Game | null = null;
  private waits = 0;
  draw: Draw = {
    pen: 15,
    fill: () => {},
    line: () => {},
    plot: () => {},
    invert: () => {},
    tile: () => {},
    revealStep: () => {},
    moongate: () => {},
    scroll: () => {},
    savePage: () => {},
    restorePage: () => {},
  };
  fx: Effects = {
    page: () => {},
    image: () => {},
    bitImage: () => {},
    transfer: () => {},
    reveal: async () => 0,
    originLogo: async () => false,
    showWD: async () => {},
    nextWDFrame: () => {},
    tilePx: () => {},
    moongatePx: () => {},
    revealPx: () => {},
  };
  sound: Sound = {
    pulse: async () => {},
    noise: async () => {},
    setHeld: () => {},
    tone: async () => {},
    sweep: async () => {},
    music: () => {},
  };

  constructor(private readonly bound: number) {
    this.text = new Text({ glyph: () => {}, clearCells: () => {}, scrollCells: () => {} });
  }

  /** One more wait: past the bound, the trial is given up. */
  private wait(): void {
    if (++this.waits > this.bound) throw new GivenUp('bound');
  }

  animateTiles(): void {}
  setClock(): void {}
  pollKey(): number {
    this.wait();
    return 0;
  }
  flushKeys(): void {}
  async sleep(): Promise<void> {
    this.wait();
    await Promise.resolve();
  }
  async waitKey(): Promise<number> {
    this.wait();
    const h = this.game;
    if (h && !h.autoHeld && h.commandPrompt === 'combat' && fieldWon(h)) return K.Escape;
    throw new GivenUp('asked');
  }
}

/**
 * Whether the fight about to begin may be a quick one, by the setting and the place: out in Britannia or the
 * Underworld, not aboard a ship or skiff; or a dungeon's corridor, not a room (combatFlags 0x80).
 */
export function mayFightQuickly(g: Game): boolean {
  const s = g.s;
  if (!g.options.quickFights) return false;
  if (s.mapId === 0) return s.partyTile < 0x20 || s.partyTile >= 0x2c;
  return g.inDungeon && (s.combatFlags & 0x80) === 0 && (s.combatFlags & 4) === 0;
}

/** The members' state the trial is judged by, and the summary made from. */
export interface Party {
  exp: number[];
  dead: boolean[];
  hp: number[];
}
export const partyOf = (g: Game): Party => {
  const m = g.s.members.slice(0, g.s.partySize);
  return { exp: m.map((p) => p.exp), dead: m.map((p) => p.status === Status.Dead), hp: m.map((p) => p.hp) };
};

/** The arrows, quarrels and thrown arms the summary counts as spent, with their names. */
const SPENT: [item: number, one: string, many: string][] = [
  [ARROWS, 'arrow', 'arrows'],
  [QUARRELS, 'quarrel', 'quarrels'],
  [0x10, 'dagger', 'daggers'],
  [0x15, 'spear', 'spears'],
  [0x16, 'throwing axe', 'throwing axes'],
  [0x13, 'flask of oil', 'flasks of oil'],
];

/** How many of `item` the party holds: ammunition by its count, a thrown arm in the pack and in hand. */
function held(g: Game, item: number): number {
  if (item === ARROWS || item === QUARRELS) return ammoHeld(g, item);
  const s = g.s;
  let n = s.equipment[item];
  for (let m = 0; m < s.partySize; m++) for (const e of s.members[m].equips) if (e === item) n++;
  return n;
}

/** Why the trial's fight is turned down, or null to keep it: the rule set out at the head of this file. */
export function judged(h: Game, before: Party): string | null {
  const s = h.s;
  if (h.autoHeld) return 'handed back';
  if (s.battleWon === 0 || !fieldWon(h)) return 'not won';
  // A foe that ran is not held against it: the field is won all the same, as it is when the player plays it.
  for (let m = 0; m < s.partySize; m++) {
    const p = s.members[m];
    if (p.status === Status.Dead) return before.dead[m] ? 'fallen' : 'a member fell';
    // Brought below a quarter by this fight: one already so low, and no lower for it, does not hold every fight back
    // until they are healed.
    if (p.hp * 4 < p.maxHp && p.hp < (before.hp[m] ?? 0)) return 'a member badly hurt';
  }
  return null;
}

/**
 * The foes the trial fought, by kind, as the fight left them (the copy's combat slots, every one this fight's own: a
 * creature taken off the field remembered by its kind, Game.gone): "4 giant rats", "1 troll".
 */
function foesFought(h: Game): string {
  const kinds = new Map<number, number>();
  h.combat.forEach((c, i) => {
    if (c.flags & CF.Player) return;
    const kind = c.flags !== 0 ? c.who : h.gone.get(i);
    if (kind === undefined) return;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  });
  const one = h.data.table(0x1856, 0x30);
  const many = h.data.table(0x18b6, 0x30);
  return [...kinds].map(([kind, n]) => `${n} ${((n === 1 ? one[kind] : many[kind]) ?? '').trim().toLowerCase()}`).join(', ');
}

/** The XP the fight earned: "40 XP each" (or "40 XP" for one), else each member's that earned any. */
function xpEarned(g: Game, before: Party): string {
  const s = g.s;
  const gains = before.exp.map((was, m) => s.members[m].exp - was);
  if (gains.every((n) => n === gains[0])) return gains[0] > 0 ? `${gains[0]} XP${gains.length > 1 ? ' each' : ''}.` : '';
  const each = gains.flatMap((n, m) => (n > 0 ? [`${s.members[m].name.trim()} ${n}`] : []));
  return each.length ? `XP: ${each.join(', ')}.` : '';
}

/**
 * The fight played in a copy of the game, unseen, and its result kept where the party won it whole (the head of this
 * file): true, the real game now as the copy left it and the message pane told; false, the real game untouched and the
 * fight still to be fought. `bound`, the waits the trial may take (QUICK_BOUND).
 */
/**
 * Why the last fight was not a quick one, or null where it was (kept): the trial's refusal - 'a member badly hurt',
 * 'given up: asked' and so on - or 'not tried: ' and why not - 'off', 'here' (not a place for one), 'chosen' (the
 * player's Attack), 'at sea', 'pirates', 'set piece', 'not wandering' (a fight begun otherwise: a room, an ambush). For
 * the development build's measures and the simulations (tools/sim/campaign.ts), never said to the player.
 */
export let lastQuickWhy: string | null = null;
/** Whether the fight about to be fought on the combat screen has its reason already (quickFight, fightBegun). */
let reasoned = false;

/**
 * A fight begun on the combat screen (combat.ts combatLoop): one that never came by quickFight is noted as never tried,
 * not left with the last fight's reason. Not a trial's own, played in its copy.
 */
export function fightBegun(g: Game): void {
  if (!g.inPlay) return;
  if (!reasoned) lastQuickWhy = 'not tried: not wandering';
  reasoned = false;
}

/** A fight that might have been quick, not tried for `why` (the callers': 'chosen', 'at sea', 'pirates', 'set piece'). */
export function notQuick(why: string): void {
  lastQuickWhy = `not tried: ${why}`;
  reasoned = true;
}

export async function quickFight(g: Game, fight: Fight, bound = QUICK_BOUND, foe?: number): Promise<boolean> {
  lastQuickWhy = null;
  if (!mayFightQuickly(g)) {
    notQuick(g.options.quickFights ? 'here' : 'off');
    return false;
  }
  const unseen = new Unseen(bound);
  const h = trialGame(g, unseen);
  const before = partyOf(g);
  const spent = SPENT.map(([item]) => held(g, item));
  // What the game's modules keep between keys - auto combat's memory, bump to act's keys queued - set aside while the
  // copy plays, and put back after: the copy's own, begun afresh, are not left to the real game.
  const autoBack = autoMemory();
  const typedBack = setAsideTyped();
  let why: string | null;
  try {
    await fight(h);
    why = judged(h, before);
  } catch (e) {
    // Given up (Unseen) - or anything else gone wrong in the copy, which is no reason to stop the real game: the fight
    // is the player's, as ever.
    why = `given up: ${e instanceof GivenUp ? e.message : (e as Error).message}`;
  } finally {
    typedBack();
    autoBack();
  }
  lastQuickWhy = why;
  if (why !== null) {
    reasoned = true;
    return false;
  }
  const foes = foesFought(h);
  await showWon(g, foe);
  commit(g, h);
  const say = (line: string): void => {
    if (!line) return;
    if (g.text.win.x !== 0) g.printChar('\n');
    g.print(`${line}\n`);
  };
  say(foes ? `Quick fight: ${foes}.` : 'Quick fight won.');
  say(xpEarned(g, before));
  for (const line of h.lootSaid ?? []) say(line);
  const used = SPENT.flatMap(([item, one, many], i) => {
    const n = spent[i] - held(g, item);
    return n > 0 ? [`${n} ${n === 1 ? one : many}`] : [];
  });
  if (used.length) say(`Used ${used.join(', ')}.`);
  // The map drawn again as the copy left it - the creature gone from it - and the party's panel; a dungeon's corridor is
  // drawn by its own fight's end (dungeon.ts), the creature taken from before the party there.
  g.viewDirty = 1;
  g.vitalsDirty = 1;
  if (g.outdoors) updateFrame(g);
  drawVitals(g);
  return true;
}

/**
 * The copy a trial is fought in: the saved game (Save's bytes - the actors among them - the worlds' creatures, the
 * object stores, the ammunition above 99, the Path, the rooms won: ultima5Saves.ts serialize) and what the save leaves
 * out that a fight reads - the map in memory and the view, the light map (or a corridor's field, made already), the
 * working bytes (Game's numbers and flags), Switch Weapon's memory and the spells last cast - on the Unseen platform,
 * with auto combat All and no sound. The random numbers are the real game's: in play the browser's, which keep none.
 */
function trialGame(g: Game, unseen: Unseen): Game {
  const h = new Game(g.data, unseen, new Save(g.s.b.slice()));
  unseen.game = h;
  restore(h, serialize(g), true);
  const from = g as unknown as Record<string, unknown>;
  const to = h as unknown as Record<string, unknown>;
  for (const key of Object.keys(g)) {
    const v = from[key];
    if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') to[key] = v;
  }
  for (const key of ['map', 'mapCopy', 'view', 'actorMap', 'groundMap', 'combatMap'] as const) h[key].set(g[key]);
  h.combatTable = g.combatTable.slice();
  h.lighthouse = { ...g.lighthouse };
  h.armsMemory = structuredClone(g.armsMemory);
  h.lastSpell = new Map(g.lastSpell);
  h.karmaMoves = { ...g.karmaMoves };
  h.rng = g.rng;
  h.options = { ...g.options, autoCombat: 'all' };
  h.text.windows.forEach((w, i) => Object.assign(w, g.text.windows[i]));
  h.text.current = g.text.current;
  h.soundOff = true;
  h.inPlay = false;
  h.drawCombatMarks = null;
  h.lootSaid = [];
  return h;
}

/**
 * The trial's game made the real one: what the save holds (as restore takes it up, but for what a fight never
 * changes - the journal, the maps seen, the words heard, the looks, the tips: a tip the copy gave was never seen), and
 * what of the rest a fight leaves behind it.
 */
function commit(g: Game, h: Game): void {
  g.s.b.set(h.s.b);
  g.ool.brit.set(h.ool.brit);
  g.ool.under.set(h.ool.under);
  g.objects = h.objects;
  g.ammoExtra = { ...h.ammoExtra };
  g.path = h.path;
  g.roomsCleared = h.roomsCleared;
  g.regalia = h.regalia;
  g.watchWorn = h.watchWorn;
  g.oldManDay = h.oldManDay;
  g.combatTable = h.combatTable;
  g.combatMap.set(h.combatMap);
  g.combatBytes.set(h.combatBytes);
  g.armsMemory = h.armsMemory;
  g.lastSpell = h.lastSpell;
  g.karmaMoves = h.karmaMoves;
  g.fightOdds = h.fightOdds;
  g.lighthouse.step = h.lighthouse.step;
  g.bumped.clear();
  for (const [k, v] of h.bumped) g.bumped.set(k, v);
  for (const key of ['bb14', 'bb15', 'bb16', 'bb17', 'turnsTaken', 'cheatedFight'] as const)
    (g as unknown as Record<string, unknown>)[key] = h[key];
}

/** The colours a creature beaten in a quick fight flashes, all of its figure in each, before it is gone (showWon). */
export const QUICK_FLASH = [0xffffff, 0xff2020, 0xffffff];
/** How long each colour of the flash is held (ms). */
const FLASH_MS = 90;

/** Thrown from the hand: a dagger, flaming oil, a spear, a throwing axe (combat.ts THROWN), a shot not a swing. */
const THROWN = [0x10, 0x13, 0x15, 0x16];

/**
 * The sound of member `m`'s blow, by the first weapon in their hands (or a spiked helm, as a fight strikes with it):
 * a shot where it strikes from afar - a bow, a sling, a wand, a thrown arm - else the swing, bare hands too.
 */
export function blowSound(g: Game, m: number): 'swing' | 'shot' {
  const equips = g.s.members[m].equips;
  const strikes = g.data.bytes(0x15fc, 0x38);
  const ranges = g.data.bytes(0x1664, 0x38);
  const weapon = [2, 3, 0].map((h) => equips[h]).find((w) => w !== 0xff && strikes[w] !== 0);
  if (weapon === undefined) return 'swing';
  return ranges[weapon] > 0 || THROWN.includes(weapon) ? 'shot' : 'swing';
}

/**
 * A quick fight won, shown before the creature is gone (the port's): a living member's blow, chosen at random - the
 * swing or the shot of what is in their hand, as a fight sounds it (combat.ts melee, rangedAttack) - and its landing on
 * the creature; and out in the world the creature `foe` itself flashing white, red and white where it stands, all of its
 * figure in each (QUICK_FLASH) - in the Retro look, whose EGA tiles take no tint, its square inverted as often; in a
 * dungeon's corridor, its picture in the view ahead (dungeon.ts flashCreature).
 */
async function showWon(g: Game, foe: number | undefined): Promise<void> {
  const s = g.s;
  const living = s.members.slice(0, s.partySize).flatMap((p, m) => (p.status === Status.Dead ? [] : [m]));
  if (!g.soundOff && living.length) {
    const m = living[g.random(0, living.length - 1)];
    if (blowSound(g, m) === 'shot') await g.sound.sweep(0x514, 300, 5, 100);
    else await g.sound.sweep(400, 0x2ee, 5, 0x96);
    void g.sound.noise(10, 3000, 2000);
  }
  if (g.inDungeon) {
    const { flashCreature } = await import('./dungeon.ts');
    await flashCreature(g, QUICK_FLASH, FLASH_MS);
    return;
  }
  if (foe === undefined || s.mapId !== 0) return;
  const a = actor(g, foe);
  const [x, y] = [((a.x - s.x + 5 + 0x80) & 0xff) - 0x80, ((a.y - s.y + 5 + 0x80) & 0xff) - 0x80];
  if (a.tile === 0 || x < 0 || x > 10 || y < 0 || y > 10) return;
  // The Retro look's tiles are the EGA's, drawn as they are, with no tint: the square inverted, as 1988 flashes a hit.
  if (g.options.tileSet !== 'standard') {
    const [px, py] = [8 + x * 16, 8 + y * 16];
    for (let k = 0; k < QUICK_FLASH.length; k++) {
      g.draw.invert(px, py, px + 15, py + 15);
      await g.p.sleep(FLASH_MS);
    }
    return;
  }
  // Its figure as the map draws a creature (world.ts drawView): among the actor tiles, in the frame it shows.
  const figure = 0x100 + (a.anim || a.tile);
  const ground = tileAt(g, a.x, a.y);
  for (const tint of QUICK_FLASH) {
    g.draw.tile(figure, x, y, ground, undefined, tint);
    await g.p.sleep(FLASH_MS);
  }
}
