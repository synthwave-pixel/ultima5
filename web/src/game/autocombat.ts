/**
 * autocombat.ts
 *
 * Auto combat (the Pause menu's line): each turn on the party's side is
 * played for the player, as keys the combat code reads like any other:
 * strike a foe in reach (with the weapon's reach), aim a missile at the
 * nearest in range, else close with the nearest foe, stepping round
 * whatever blocks the way; with the field won, loot it (Loot and Leave) and leave it. All plays every
 * such turn, until B is pressed twice in quick succession or Auto combat is
 * changed in the Pause menu (Start, Select, Escape); any other key pressed
 * meanwhile is let go. Allies plays every
 * one but the Avatar's - the other members, and the creatures summoned or
 * charmed to the party's side - while the player plays the Avatar: keys
 * are the player's then, and one pressed in an ally's turn is let go; the
 * field won, the allies wait for the Avatar to leave it. One of the party
 * charmed against it is struck as a foe with the Classic rules, as in
 * 1988, and let alone with the Modern, the charm wearing off.
 */

import { actor, actorTileAtRev, treasureLies } from './actors.ts';
import {
  arenaFree,
  autoPlaysTurn,
  avatarAt,
  canStrike,
  combatantAt,
  creatureReach,
  distance,
  keepsLastThrown,
  onMonsterSide,
  snapTarget,
  snapTargets,
  aimableFoes,
} from './combat.ts';
import { autoTitle } from './frame.ts';
import { lootField, lootOffer } from './loot.ts';
import { CF, Game } from './game.ts';
import { K } from './io.ts';
import { eased } from './settings.ts';
import { setAutoCombat } from './solo.ts';
import { fieldWon } from './turn.ts';
import { MAGIC_AXE, armsKind, handsOf, planSwitch } from './switchWeapon.ts';
import { THROWN, unloaded } from './zstats.ts';
import { T } from './tiles.ts';
import { tileAt } from './world.ts';

/** A corpser's picture while it is under the ground (combat.ts combatantAt). */
const BURIED_CORPSER = 0xf4;

/** How long each automatic key waits, so the fight can be followed. */
const PACE_MS = 120;

let lastPlace = '';
let stuck = 0;
/**
 * Rounds in a row with no foe hurt and none down (Game.autoIdle counts the party's turns, each of its side a turn a
 * round): past this the fight is going nowhere - foes out of reach, blows that never land, an ally striking at a wall -
 * and the player takes over. Rounds, not turns, so a full party is given as long as one alone (discussion #97).
 */
const MAX_IDLE_ROUNDS = 15;
/** Keys in a row spent moving the crosshair. */
let aiming = 0;
/** Whether the player has been told, this fight, that the field is won and there is treasure on it. */
let toldOfTreasure = false;
const MAX_AIMING = 40;

/**
 * Auto combat's memory between its keys set aside, begun afresh, while a quick fight's trial plays in a game of its own
 * (quickFights.ts): the function that puts it back, the trial's not left to the real game's next fight.
 */
export function autoMemory(): () => void {
  const kept = { lastPlace, stuck, aiming, toldOfTreasure };
  lastPlace = '';
  stuck = aiming = 0;
  toldOfTreasure = false;
  return () => void ({ lastPlace, stuck, aiming, toldOfTreasure } = kept);
}

/** How far apart two squares are for a weapon: the game's own measure (combat.ts distance), as the crosshair is held to. */
const reach = (x1: number, y1: number, x2: number, y2: number): number => distance(x1, y1, x2, y2);
/** Beside: next to it, the diagonals too. */
const beside = (x1: number, y1: number, x2: number, y2: number): boolean => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2)) <= 1;

/**
 * Whether member combatant `me` should Switch Weapon now: from a ranged weapon with a foe beside them (where a
 * ranged attack is interrupted), or from no weapon at all (a bow with nothing to shoot counts as none), to their melee
 * arms; from melee arms with no foe within their reach nor within 3 squares (a switch is a turn each way, a foe so
 * near closed with sooner), to their ranged - a dagger, spear or axe to throw reaching only as far as the arm here, so
 * that a bow is drawn before the stock is thrown away. Only where Switch Weapon would
 * take up the arms wanted, and not twice from the same place with the same hands.
 */
function switchWanted(g: Game, me: (typeof g.combat)[number], foes: { x: number; y: number }[]): boolean {
  const hands = handsOf(g, me.who);
  const kind = armsKind(g, hands);
  const ranges = g.data.bytes(0x1664, 0x38);
  const arm = Math.max(1, ...hands.filter((i) => !THROWN.includes(i)).map((i) => ranges[i] ?? 0));
  const near = Math.min(...foes.map((f) => reach(f.x, f.y, me.x, me.y)));
  const besideMe = foes.some((f) => beside(f.x, f.y, me.x, me.y));
  // The magic axe strikes a foe beside as well as one off (no foe interrupts it): kept in hand.
  const interrupted = besideMe && !hands.includes(MAGIC_AXE);
  const want =
    kind === null || (kind === 'ranged' && interrupted) ? 'melee' : kind === 'melee' && near > Math.max(3, arm) ? 'ranged' : null;
  if (!want) return false;
  const plan = planSwitch(g, me.who);
  if (typeof plan === 'string' || plan.to !== want) return false;
  // Not of itself to arms that are used up as they are thrown - the party's flasks of oil: the player's to spend.
  if (want === 'ranged' && plan.items.some((i) => THROWN.includes(i))) return false;
  const place = `${g.s.combatTurn},${me.x},${me.y},${hands.join('.')}`;
  if (place === g.autoSwitchedAt) return false;
  g.autoSwitchedAt = place;
  return true;
}

/** Whether the Avatar is on the field and can take a turn: alive, awake, and not charmed or possessed against the party. */
function avatarActs(g: Game): boolean {
  const i = avatarAt(g);
  return i >= 0 && (g.combat[i].flags & (CF.Dead | CF.Asleep | CF.Charmed)) === 0 && !onMonsterSide(g, i);
}

/**
 * The fight going nowhere, or somewhere only the player can take it: auto combat, All or Allies, is held for the rest
 * of this fight, the player playing from here, and is there for the next (issue #49) - changed in the Pause menu, it
 * plays again at once (solo.ts setAutoCombat).
 */
function handBack(g: Game, why: string): void {
  g.autoHeld = true;
  if (g.text.win.x !== 0) g.printChar('\n');
  g.print(`(Auto: ${why})\n`);
}

/** How soon after a B in a turn auto combat played a second B turns it off (ms): a double press. */
const BACK_TWICE_MS = 400;

/**
 * What a key the player pressed while auto combat plays a turn is (input.ts): one that holds the game (Start, Select,
 * Escape), its Pause menu already shown; B; or any other, let go.
 */
export type AutoInterrupt = (key: number) => Promise<'pause' | 'back' | 'other'>;

/**
 * The keys pressed while auto combat plays the turn, each taken now and let go but for two (the port's): one that holds
 * the game opens the Pause menu, where Auto combat can be changed, the turn then played - or left to the player - as it
 * stands; and B twice in quick succession turns auto combat off. Whether the player is to take the turn after.
 */
async function keysPressed(g: Game, interrupt?: AutoInterrupt): Promise<boolean> {
  for (let key = g.p.pollKey(); key !== 0; key = g.p.pollKey()) {
    const what = (await interrupt?.(key)) ?? 'other';
    if (what === 'pause') {
      while (g.p.pollKey() !== 0); // what was pressed before it, let go
      return g.options.autoCombat === 'off' || !autoPlaysTurn(g);
    }
    if (what !== 'back') continue;
    // Timed by its press, not by when it is read: two Bs pressed quickly while the foes moved, the first read before
    // they did and the second after, are a double press all the same (issue #40).
    const now = g.p.pressedAt?.() ?? g.p.now?.() ?? 0;
    if (now - g.autoBackAt < BACK_TWICE_MS) {
      g.autoBackAt = -Infinity;
      setAutoCombat(g, 'off');
      while (g.p.pollKey() !== 0);
      if (g.text.win.x !== 0) g.printChar('\n');
      g.print('Auto combat off\n');
      return true;
    }
    g.autoBackAt = now;
  }
  return false;
}

/**
 * The player's keys heeded between turns (combat.ts combatLoop, after each turn - the foes' as well), where auto
 * combat plays every turn on the party's side - All, or Allies with the Avatar fallen - so a Pause, or B twice, acts as
 * soon as the turn in progress ends, not at the party's next turn, a fight with many foes later (issue #40). With
 * Allies and the Avatar standing the keys are left waiting, for the Avatar's own turn.
 */
export async function heedKeys(g: Game, interrupt: AutoInterrupt): Promise<void> {
  const mode = g.options.autoCombat;
  const avatar = avatarAt(g);
  const standing = avatar >= 0 && (g.combat[avatar].flags & CF.Dead) === 0;
  // Handed back for the fight (handBack): the keys are the player's.
  if (mode === 'off' || g.autoHeld || (mode === 'allies' && standing)) return;
  await keysPressed(g, interrupt);
}

/**
 * The key auto combat presses now, or 0 to leave it to the player. `interrupt` says what each key the player pressed
 * meanwhile is (keysPressed): a key held for the Avatar's own turn, with Allies, is left for it.
 */
export async function autoKey(g: Game, interrupt?: AutoInterrupt): Promise<number> {
  const s = g.s;
  const allies = g.options.autoCombat === 'allies';
  // With Allies the player plays the Avatar, the keys theirs: nothing is taken from them on the Avatar's turn.
  // Handed back for the fight (handBack), the turns are the player's, All's as Allies'.
  if (g.autoHeld || (allies && (s.combatTurn > 0x1f || !autoPlaysTurn(g)))) return 0;
  if (await keysPressed(g, interrupt)) return 0;
  if (s.combatTurn > 0x1f) return 0;
  const me = g.combat[s.combatTurn];
  // The party's own - its members, and the creatures summoned or charmed to its side, whose turns are asked as a
  // member's are (they waited on a press, every one of them, where auto combat played the members).
  if (onMonsterSide(g, s.combatTurn)) return 0;
  // "Auto" on the map's top border while the turn is played for the player (taken down as it is theirs: input.ts).
  autoTitle(g, true);
  g.autoShown = true;
  const member = (me.flags & CF.Player) !== 0;
  // One of the party charmed against it: a foe with the Classic rules, as 1988's player had to strike them; with the
  // Modern let alone - the charm wears off (combat.ts shakeCharm), and a blow could kill the Avatar.
  const spared = (i: number): boolean =>
    eased(g.options) && (g.combat[i].flags & (CF.Player | CF.Charmed | CF.Dead)) === (CF.Player | CF.Charmed);
  // A corpser under the ground (its picture 0xf4) no blow reaches - Attack finds "Nothing!" there (combat.ts
  // combatantAt) - so it is no foe to aim at or close with while it is under: unseen, as a foe vanished is.
  const buried = (i: number): boolean => actor(g, g.combat[i].actor).anim === BURIED_CORPSER;
  const foes = g.combat.filter(
    (c, i) =>
      c.flags !== 0 && (c.flags & CF.Dead) === 0 && (c.flags & CF.Invisible) === 0 && !buried(i) && onMonsterSide(g, i) && !spared(i),
  );
  foes.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
  /**
   * A foe on this one's own square: an invisible ghost or a buried corpser walked onto and come back (what cannot be
   * seen does not block, as in 1988: docs/fixing-1988.md), or a swarm set down together. Nothing strikes its own
   * square - Attack asks a way, and the crosshair loosed there takes nothing - so it is never aimed at: the member steps
   * off it, and strikes it from beside.
   */
  const here = (c: { x: number; y: number }): boolean => c.x === me.x && c.y === me.y;
  await g.p.sleep(PACE_MS);
  if (s.crosshair !== 0) {
    // Aiming that goes nowhere (a foe the crosshair cannot be brought to) is given up, and the fight handed back.
    if (++aiming > MAX_AIMING) {
      aiming = 0;
      handBack(g, "can't aim");
      return K.Escape;
    }
    // A creature on the party's side looses at its snap target (combat.ts snapTarget): a foe along a clear line for
    // what it throws, spits or breathes, not the nearest foe the aim starts on - which may stand behind a rock that
    // takes the shot, turn after turn. A member at a foe the weapon aimed reaches along a clear line (aimableFoes):
    // the one it struck last while it is one, else the nearest - not where the aim began (issue #40).
    const aimed = member ? memberAim(g, s.combatTurn, spared) : snapTarget(g, s.combatTurn);
    const pick = aimed >= 0 && here(g.combat[aimed]) ? -1 : aimed;
    // Loosed only at a foe: not at a creature summoned or charmed to the party's side the crosshair lies on or passes.
    const on = combatantAt(g, s.crossX, s.crossY);
    if (on >= 0 && on !== s.combatTurn && onMonsterSide(g, on) && !spared(on) && (pick < 0 || on === pick)) return K.Enter;
    const range = !member
      ? creatureReach(g, me.who)
      : s.weapon === 0xff || s.weapon === 0 || keepsLastThrown(g, s.weapon)
        ? 1
        : Math.max(1, g.data.bytes(0x1664, 0x38)[s.weapon] ?? 1);
    const f = pick >= 0 ? g.combat[pick] : foes.find((c) => !here(c) && reach(c.x, c.y, me.x, me.y) <= range);
    if (!f) return K.Escape;
    const dx = Math.sign(f.x - s.crossX);
    const dy = Math.sign(f.y - s.crossY);
    // On the foe already - one of the party's own, turned against it, whom the first test does not know for a foe.
    if (!dx && !dy) return K.Enter;
    if (dx && dy) return dx < 0 ? (dy < 0 ? 0xd3 : 0xd4) : dy < 0 ? 0xd5 : 0xd6;
    return dx < 0 ? K.Left : dx > 0 ? K.Right : dy < 0 ? K.Up : K.Down;
  }
  aiming = 0;
  if (g.commandPrompt !== 'combat') return 0;
  // Only friends charmed left, with the eased rules: the turn passed while the charm wears off - unless a foe still
  // stands unseen (a Shadow Lord that disappears): the charm is held by one that cannot be struck, the charmed strike on,
  // and passing would only wait for them to kill the party, so the fight is handed back to the player.
  if (foes.length === 0 && g.combat.some((_, i) => spared(i))) {
    const unseen = g.combat.some(
      (c, i) => c.flags !== 0 && (c.flags & (CF.Dead | CF.Invisible)) === CF.Invisible && onMonsterSide(g, i) && !spared(i),
    );
    if (!unseen) return K.Space;
    handBack(g, 'foe unseen');
    return 0;
  }
  // Foes left, every one of them unseen (vanished, to come again, or a corpser under the ground): the field is not won - the turn passed, while the
  // fight is watched for going nowhere as any other is. A dungeon room's would otherwise be taken for won at once.
  const unseenFoes = g.combat.filter(
    (c, i) =>
      c.flags !== 0 && (c.flags & CF.Dead) === 0 && ((c.flags & CF.Invisible) !== 0 || buried(i)) && onMonsterSide(g, i) && !spared(i),
  );
  if (foes.length === 0 && unseenFoes.length > 0) {
    if (idle(g, unseenFoes)) return 0;
    return K.Space;
  }
  if (foes.length === 0) {
    // With Allies, the field won is the Avatar's to leave - by Leave combat, Loot and Leave, or a room's exit - and the
    // allies pass till their turn comes; with no Avatar to take it (fallen, asleep, charmed), as All does.
    if (allies && avatarActs(g)) return K.Space;
    if ((s.combatFlags & 0x80) !== 0) {
      // A dungeon room is left by its exits, which the player chooses: hand the party back.
      handBack(g, 'room won');
      return 0;
    }
    // Treasure on the field is taken as Loot and Leave takes it (loot.ts): each chest made safe and opened by whoever
    // does it best, everything lying about picked up, and the field left. A chest that cannot be opened without
    // risking a life is the player's: the party waits for them, and auto combat is still on for the next fight.
    if (fieldWon(g) && treasureLies(g)) {
      if (!toldOfTreasure && lootOffer(g) === 'show' && (await lootField(g))) return K.Escape;
      if (!toldOfTreasure) g.print('(treasure lies here)\n');
      toldOfTreasure = true;
      return 0;
    }
    return fieldWon(g) ? K.Escape : K.Space;
  }
  toldOfTreasure = false;
  if (idle(g, foes)) return 0;
  if (foes.some(here)) {
    const off = [K.Up, K.Right, K.Down, K.Left].find((k) => {
      const [dx, dy] = STEPS.get(k) ?? [0, 0];
      return onField(me.x + dx, me.y + dy) && arenaFree(g, actor(g, me.actor).tile, me.x + dx, me.y + dy);
    });
    if (off !== undefined) return off;
  }
  const f = foes[0];
  const d = reach(f.x, f.y, me.x, me.y);
  // The arms in hand the wrong ones for the fight as it stands: Switch Weapon (switchWeapon.ts), its turn spent.
  if (member && switchWanted(g, me, foes)) return 0x57;
  // A bow or crossbow with nothing to shoot and no melee arms to switch to (kept in hand with the Modern and Story
  // rules): Attack would only say so, again and again - the player's to choose what this member does.
  if (member && unloaded(g, me.who)) {
    handBack(g, 'nothing to shoot');
    return 0;
  }
  // A member strikes where Attack would find a foe for one of their hands (combat.ts canStrike: a shot or a throw
  // only along a clear line) - else, as with a weapon reaching no foe, its aim backed out of again and again; a
  // creature on the party's side where it has a snap target (combat.ts snapTargets: a neighbour, or what it throws
  // within its reach along a clear line), or the nearest foe is one of the party charmed against it (no snap target
  // ever) within its reach.
  const targets = foes.map((c) => g.combat.indexOf(c));
  const creatureStrikes = (): boolean =>
    snapTargets(g, s.combatTurn).length > 0 ||
    ((f.flags & CF.Player) !== 0 && (beside(f.x, f.y, me.x, me.y) || d <= creatureReach(g, me.who)));
  if (member ? canStrike(g, s.combatTurn, targets) : creatureStrikes()) return 0x41;
  // The way to the nearest foe that can be reached, round whatever is in between (a ship's rail, a plank, a
  // wall): the first step of it. Where no foe can be reached, the greedy step of old, which at least keeps moving.
  const step = firstStep(g, me.x, me.y, actor(g, me.actor).tile, foes, member);
  if (step !== 0) {
    stuck = 0;
    const [dx, dy] = STEPS.get(step) ?? [0, 0];
    if (!rubble(g, me.x + dx, me.y + dy)) return step;
    // Over the rocks a fallen gargoyle leaves: climbed, that way (input.ts bumpInto).
    g.bumpDir = step;
    return KLIMB;
  }
  const place = `${s.combatTurn},${me.x},${me.y}`;
  stuck = place === lastPlace ? stuck + 1 : 0;
  lastPlace = place;
  // Hemmed in (the party's own on every side, water beyond): each way tried once, a blocked step costing no turn,
  // then the turn passed - else the same member tries the four ways for ever. Never the way off the field, where a
  // step leaves the fight (combat.ts movePlayer): a member on a dungeon room's edge, its foes behind a wall, walked out
  // of the room (issue #49).
  const ways = [K.Up, K.Right, K.Down, K.Left].filter((k) => {
    const [sx, sy] = STEPS.get(k) ?? [0, 0];
    return onField(me.x + sx, me.y + sy);
  });
  if (stuck > ways.length) {
    stuck = 0;
    return K.Space;
  }
  if (stuck > 0) return ways[stuck % ways.length];
  const dx = Math.sign(f.x - me.x);
  const dy = Math.sign(f.y - me.y);
  return Math.abs(f.y - me.y) >= Math.abs(f.x - me.x) && dy ? (dy < 0 ? K.Up : K.Down) : dx < 0 ? K.Left : K.Right;
}

/**
 * The fight going nowhere (MAX_IDLE_ROUNDS), handed back if so: the foes' hit points and number, `foes`, lower than at
 * the party's turn before - a foe hurt or down since. Measured against the turn before, not the fight's lowest, so a
 * foe come back from vanishing, a copy split off or a daemon gated in does not leave the blows that follow uncounted
 * till the total is back below where it was (discussion #97).
 */
function idle(g: Game, foes: Game['combat']): boolean {
  const s = g.s;
  const left = foes.reduce((n, c) => n + 1000 + (c.flags & CF.Player ? s.members[c.who].hp : c.hp), 0);
  const progress = left < g.autoProgress;
  g.autoProgress = left;
  if (progress) {
    g.autoIdle = 0;
    return false;
  }
  const side = g.combat.filter((c, i) => c.flags !== 0 && (c.flags & CF.Dead) === 0 && !onMonsterSide(g, i)).length;
  if (++g.autoIdle <= MAX_IDLE_ROUNDS * Math.max(1, side)) return false;
  g.autoIdle = 0;
  g.autoProgress = Infinity;
  handBack(g, 'no progress');
  return true;
}

const KLIMB = 0x4b;
const STEPS = new Map<number, [number, number]>([
  [K.Up, [0, -1]],
  [K.Right, [1, 0]],
  [K.Down, [0, 1]],
  [K.Left, [-1, 0]],
]);

/** Whether (x, y) is on the field: a step off it leaves the fight. */
const onField = (x: number, y: number): boolean => x >= 0 && y >= 0 && x <= 0xa && y <= 0xa;

/** The rocks a fallen gargoyle leaves at (x, y), with no one on them: a member Klimbs onto them (combat.ts klimb). */
function rubble(g: Game, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x <= 0xa && y <= 0xa && tileAt(g, x, y) === T.T4C && actorTileAtRev(g, x, y, 0) === 0;
}

/**
 * A breadth-first search of the arena from (x, y), over the squares this
 * member can enter - or climb, the party's own over rocks - to any square next
 * to one of the foes: the key of the first step along the shortest such way,
 * or 0 when no foe can be reached.
 */
function firstStep(g: Game, x: number, y: number, tile: number, foes: { x: number; y: number }[], climbs: boolean): number {
  const N = 11;
  const key = (cx: number, cy: number): number => cy * N + cx;
  const nextTo = (cx: number, cy: number): boolean => foes.some((f) => beside(f.x, f.y, cx, cy));
  const from = new Int8Array(N * N).fill(-1);
  const start = key(x, y);
  from[start] = 4;
  const queue = [start];
  const dirs: [number, number, number][] = [
    [0, -1, K.Up],
    [1, 0, K.Right],
    [0, 1, K.Down],
    [-1, 0, K.Left],
  ];
  for (let at = 0; at < queue.length; at++) {
    const c = queue[at];
    const cx = c % N;
    const cy = Math.trunc(c / N);
    for (let d = 0; d < 4; d++) {
      const nx = cx + dirs[d][0];
      const ny = cy + dirs[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const n = key(nx, ny);
      if (from[n] !== -1 || !(arenaFree(g, tile, nx, ny) || (climbs && rubble(g, nx, ny)))) continue;
      from[n] = c === start ? d : from[c];
      if (nextTo(nx, ny)) return dirs[from[n]][2];
      queue.push(n);
    }
  }
  return 0;
}

/**
 * The foe a member's blow is aimed at by auto combat: one the weapon being aimed reaches along a clear line
 * (aimableFoes), not one spared - the foe last struck while it is one, else the nearest; -1 for none.
 */
function memberAim(g: Game, i: number, spared: (j: number) => boolean): number {
  const list = aimableFoes(g, i, g.s.weapon).filter((j) => !spared(j));
  if (list.includes(g.snapMemory[i])) return g.snapMemory[i];
  return list[0] ?? -1;
}
