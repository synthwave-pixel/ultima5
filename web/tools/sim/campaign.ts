/**
 * campaign.ts (a balance simulation, run by hand)
 *
 * A whole game's fighting, headless: one party, kept from fight to fight, through the game's stages in order - the
 * lowlands about Britain, Britannia at large, the dungeons, the Underworld, and Hythloth to Doom - meeting the wandering
 * creatures each stage has, gear bought as it goes and members joining, camping for the old man's levels when one is
 * due and resting when hurt. Each fight begins as a wandering monster's does (combat.ts attackCombat), so Quick fights
 * decides it where the build has them; a fight on the combat screen is played as a player would (tactics.ts: heals and
 * attack spells where called for, auto combat's keys the rest), a hand-back by auto combat counted and played on.
 *
 * It writes one JSON line per fight (with `out=file`) and prints a summary: fights quick and on the screen and why,
 * each member's XP and level at each stage's end, the grind (extra fights to reach a stage's level), deaths, rests,
 * camps, mixtures and arrows spent, and auto combat's hand-backs by reason.
 *
 *   node --import ./tools/node-ts.mjs tools/sim/campaign.ts [-- seed=1] [rules=modern] [quick=on|off] [grind=on|off]
 *     [out=path.jsonl] [label=name]
 *
 * It runs on any build: on one without Quick fights every fight is on the screen, and auto combat's hand-backs carry no
 * reason (counted as "held").
 */

import { writeFileSync } from 'node:fs';
import { actor } from '../../src/game/actors.ts';
import { autoKey } from '../../src/game/autocombat.ts';
import * as quickFights from '../../src/game/quickFights.ts';
import { attackCombat } from '../../src/game/combat.ts';
import { K } from '../../src/game/io.ts';
import { enterWorld } from '../../src/game/outdoors.ts';
import { restedMp } from '../../src/game/rest.ts';
import { journeyOnward } from '../../src/game/run.ts';
import { earnedLevel, Status } from '../../src/game/save.ts';
import { T } from '../../src/game/tiles.ts';
import { restore, serialize } from '../../src/game/ultima5Saves.ts';
import { setTileAt } from '../../src/game/world.ts';
import { newGame } from '../../tests/helpers.ts';
import { SP, tacticKey } from './tactics.ts';

const args = process.argv.slice(2).filter((a) => a !== '--');
const arg = (name: string, dflt: string): string => args.find((a) => a.startsWith(name + '='))?.slice(name.length + 1) ?? dflt;
const SEED = Number(arg('seed', '1'));
const RULES = arg('rules', 'modern') as 'modern' | 'story' | 'classic';
const QUICK = arg('quick', 'on') === 'on';
const GRIND = arg('grind', 'on') === 'on';
const OUT = arg('out', '');
const LABEL = arg('label', `${RULES}${QUICK ? '' : '-noquick'}`);

/** Items by name (DATA.OVL's table, game/zstats.ts). */
const I = {
  leatherHelm: 0x00, chainCoif: 0x01, ironHelm: 0x02, spikedHelm: 0x03,
  smallShield: 0x04, largeShield: 0x05, spikedShield: 0x06, magicShield: 0x07, jewelShield: 0x08,
  cloth: 0x09, leather: 0x0a, ringMail: 0x0b, scale: 0x0c, chain: 0x0d, plate: 0x0e, mystic: 0x0f,
  dagger: 0x10, sling: 0x11, mainGauche: 0x14, shortSword: 0x17, mace: 0x18, arrows: 0x1b, crossbow: 0x1c,
  quarrels: 0x1d, longSword: 0x1e, magicBow: 0x24, silverSword: 0x25, magicAxe: 0x26, mysticSword: 0x29,
  ringOfProtection: 0x2b, ringOfRegeneration: 0x2c, amuletOfTurning: 0x2d, spikedCollar: 0x2e, ankh: 0x2f,
} as const; // prettier-ignore
const NONE = 0xff;

/**
 * The game's stages in the order a player meets them: the party's size and what it wears there (bought on arriving),
 * the creatures that wander there, how many fights a player meets crossing it, and the level the party wants before
 * going on (the grind: fights met till every member has it, at the stage's end, capped).
 */
interface Stage {
  name: string;
  size: number;
  kit: number[][];
  mixed: Partial<Record<keyof typeof SP, number>>;
  pool: string[];
  fights: number;
  ready: number;
}

const STAGES: Stage[] = [
  {
    name: 'Lowlands',
    size: 3,
    kit: [
      [I.leatherHelm, I.leather, I.shortSword, I.smallShield, NONE, I.ankh],
      [NONE, I.leather, I.crossbow, NONE, NONE, NONE],
      [NONE, I.leather, I.mace, I.smallShield, NONE, NONE],
    ],
    mixed: { heal: 3, missile: 3 },
    pool: ['GIANT RATS', 'BATS', 'SPIDERS', 'INSECTS', 'SNAKES', 'SLIME', 'ORCS', 'MONGBATS'],
    fights: 30,
    ready: 3,
  },
  {
    name: 'Britannia',
    size: 4,
    kit: [
      [I.ironHelm, I.chain, I.longSword, I.smallShield, NONE, I.ankh],
      [I.ironHelm, I.chain, I.longSword, I.smallShield, NONE, NONE],
      [I.leatherHelm, I.leather, I.crossbow, NONE, NONE, NONE],
      [I.spikedHelm, I.scale, I.mace, I.spikedShield, NONE, NONE],
    ],
    mixed: { heal: 8, missile: 8, fireBolt: 4, protection: 2 },
    pool: ['ORCS', 'SKELETONS', 'ETTINS', 'HEADLESSES', 'GREMLINS', 'WISPS', 'ROTWORMS', 'TROLLS', 'CORPSERS', 'MONGBATS', 'SNAKES'],
    fights: 50,
    ready: 4,
  },
  {
    name: 'Dungeons',
    size: 6,
    kit: [
      [I.ironHelm, I.plate, I.longSword, I.largeShield, NONE, I.ankh],
      [I.ironHelm, I.chain, I.longSword, I.largeShield, NONE, NONE],
      [I.chainCoif, I.chain, I.crossbow, NONE, NONE, NONE],
      [NONE, I.leather, I.dagger, NONE, NONE, NONE],
      [I.spikedHelm, I.scale, I.mace, I.spikedShield, NONE, NONE],
      [NONE, I.leather, I.sling, NONE, NONE, NONE],
    ],
    mixed: { heal: 10, greatHeal: 4, missile: 10, fireBolt: 8, negateMagic: 2, protection: 4 },
    pool: ['SKELETONS', 'GHOSTS', 'GAZERS', 'SLIME', 'ROTWORMS', 'GREMLINS', 'GIANT RATS', 'BATS', 'SPIDERS', 'ORCS', 'TROLLS'],
    fights: 70,
    ready: 5,
  },
  {
    name: 'Underworld',
    size: 6,
    kit: [
      [I.ironHelm, I.plate, I.silverSword, I.magicShield, I.ringOfProtection, I.ankh],
      [I.ironHelm, I.plate, I.magicAxe, I.largeShield, NONE, NONE],
      [I.chainCoif, I.chain, I.magicBow, NONE, NONE, NONE],
      [NONE, I.leather, I.dagger, NONE, I.ringOfProtection, NONE],
      [I.spikedHelm, I.plate, I.magicAxe, I.largeShield, NONE, NONE],
      [NONE, I.leather, I.sling, NONE, NONE, NONE],
    ],
    mixed: { heal: 10, greatHeal: 6, missile: 10, fireBolt: 10, negateMagic: 3, protection: 4 },
    pool: ['DAEMONS', 'GARGOYLE', 'REAPERS', 'GAZERS', 'ETTINS', 'TROLLS', 'WISPS', 'DRAGONS', 'HEADLESSES'],
    fights: 50,
    ready: 6,
  },
  {
    name: 'Hythloth-Doom',
    size: 6,
    kit: [
      [I.spikedHelm, I.mystic, I.mysticSword, I.jewelShield, I.ringOfRegeneration, I.amuletOfTurning],
      [I.spikedHelm, I.plate, I.magicAxe, I.jewelShield, I.ringOfProtection, I.spikedCollar],
      [I.ironHelm, I.plate, I.magicBow, NONE, I.ringOfProtection, NONE],
      [I.chainCoif, I.chain, I.magicBow, NONE, I.ringOfProtection, NONE],
      [I.spikedHelm, I.plate, I.magicAxe, I.magicShield, I.ringOfProtection, I.spikedCollar],
      [I.chainCoif, I.chain, I.magicBow, NONE, I.ringOfProtection, NONE],
    ],
    mixed: { heal: 10, greatHeal: 10, fireBolt: 10, deathBolt: 10, fireStorm: 6, negateMagic: 6, protection: 4 },
    pool: ['DAEMONS', 'DRAGONS', 'REAPERS', 'GARGOYLE', 'GAZERS', 'WISPS', 'SKELETONS', 'GHOSTS'],
    fights: 60,
    ready: 7,
  },
]; // prettier-ignore

/** Extra fights a stage may take to reach its level before the party goes on regardless. */
const MOST_GRIND = 400;
/** Keys a fight on the screen may take before it is given up. */
const MOST_KEYS = 40000;

interface FightRow {
  label: string;
  seed: number;
  n: number;
  stage: string;
  grind: boolean;
  monster: string;
  quick: boolean;
  won: boolean;
  wiped: boolean;
  stuck: boolean;
  keys: number;
  handBacks: string[];
  why: string | null;
  deaths: number;
  xp: number[];
  levels: number[];
}

const { g, p } = newGame(SEED * 7919 + 17);
journeyOnward(g);
// Auto combat off in the game itself: the player below presses its keys (autoKey) between its own spells, as armour.ts
// does - turned on, it would play every turn itself and the player's heals never be cast. A Quick fight's unseen copy
// turns it on for itself.
Object.assign(g.options, { input: 'letters', autoCombat: 'off', rules: RULES, autoAim: true, quickFights: QUICK });
const s = g.s;
const names = g.data.table(0x18b6, 0x30).map((n) => n.trim());
const kindOf = (name: string): number => {
  const k = names.indexOf(name);
  if (k < 0) throw new Error(`no creature ${name}`);
  return k;
};
const rows: FightRow[] = [];
const tally = {
  rests: 0,
  camps: 0,
  resurrections: 0,
  wipes: 0,
  stuck: 0,
  cures: 0,
  mixturesCast: 0,
  ammoUsed: 0,
};
let n = 0;

/** The party on grass outside Britain, the creatures about it cleared. */
function standOutside(): void {
  Object.assign(s, { mapId: 0, level: 0, x: 86, y: 110, partyTile: 0x1c });
  enterWorld(g);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) setTileAt(g, 86 + dx, 110 + dy, T.Grass);
  for (let i = 1; i < 0x20; i++) actor(g, i).tile = actor(g, i).anim = 0;
}

/** A stage begun: members joining (with the least experienced member's XP), gear bought, spells mixed, arrows bought. */
function arrive(stage: Stage): void {
  const lowest = Math.min(...s.members.slice(0, s.partySize).map((m) => m.exp));
  for (let i = s.partySize; i < stage.size; i++) {
    const m = s.members[i];
    m.exp = lowest;
    m.level = earnedLevel(lowest);
    m.maxHp = m.hp = m.level * 30;
    m.status = Status.Good;
  }
  s.partySize = stage.size;
  stage.kit.forEach((kit, i) => s.members[i].equips.set(kit));
  restock(stage);
}

/** Spells mixed and arrows bought back to the stage's stock (what a player keeps up between fights). */
function restock(stage: Stage): void {
  for (const [name, k] of Object.entries(stage.mixed)) {
    const sp = SP[name as keyof typeof SP];
    if (s.mixtures[sp] < k) s.mixtures[sp] = k;
  }
  s.equipment[I.arrows] = Math.max(s.equipment[I.arrows], 99);
  s.equipment[I.quarrels] = Math.max(s.equipment[I.quarrels], 99);
}

/** After a fight: the fallen raised (a healer's), the poisoned cured, a rest where anyone is badly hurt, a camp for levels. */
function recover(stage: Stage): number {
  let deaths = 0;
  for (let i = 0; i < s.partySize; i++) {
    const m = s.members[i];
    if (m.status === Status.Dead) {
      deaths++;
      tally.resurrections++;
      m.status = Status.Good;
      m.hp = m.maxHp;
    }
    if (m.status === Status.Poisoned || m.status === Status.Sleeping) {
      if (m.status === Status.Poisoned) tally.cures++;
      m.status = Status.Good;
    }
  }
  const hurt = s.members.slice(0, s.partySize).some((m) => m.hp * 2 < m.maxHp);
  const due = s.members.slice(0, s.partySize).some((m) => earnedLevel(m.exp) > m.level);
  if (due) {
    tally.camps++;
    for (let i = 0; i < s.partySize; i++) {
      const m = s.members[i];
      const level = Math.min(8, earnedLevel(m.exp));
      if (level > m.level) {
        m.level = level;
        m.maxHp = level * 30;
        const stat = (['str', 'dex', 'int'] as const)[(n + i) % 3];
        m[stat] = Math.min(m[stat] + 1, 30);
      }
    }
  }
  if (hurt || due) {
    if (hurt) tally.rests++;
    for (let i = 0; i < s.partySize; i++) {
      const m = s.members[i];
      m.hp = m.maxHp;
      m.mp = restedMp(g, i);
    }
    restock(stage);
  }
  return deaths;
}

/** One wandering creature met, walked into: the fight, however it is fought, and what it came to. */
async function meet(stage: Stage, monster: string, grind: boolean): Promise<void> {
  standOutside();
  const kind = kindOf(monster);
  const tile = 0x40 + kind * 4;
  Object.assign(actor(g, 1), { tile, anim: tile, x: 87, y: 110, z: 0, b5: 0 });
  const before = serialize(g);
  const mixturesBefore = s.mixtures.reduce((a, b) => a + b, 0);
  const ammoBefore = s.equipment[I.arrows] + s.equipment[I.quarrels];
  let keys = 0;
  let screen = false;
  const handBacks: string[] = [];
  const logFrom = p.log.length;
  let heldFrom = logFrom;
  const fallen = (): boolean => s.members.slice(0, s.partySize).every((m) => m.status === Status.Dead);
  p.next = async () => {
    if (fallen()) throw new Error('fallen');
    if (++keys > MOST_KEYS) throw new Error('never ended');
    if (g.commandPrompt === 'combat') screen = true;
    if (g.autoHeld) {
      // Auto combat handed the fight back: counted by the reason it gave (the last said since the one before), and
      // the player plays on as it would have (taken up again).
      const since = p.log.slice(heldFrom).replace(/\s+/g, ' ');
      const said = [...since.matchAll(/\(Auto: ([^)]*)\)/g)].pop();
      handBacks.push(said ? said[1] : 'held');
      heldFrom = p.log.length;
      g.autoHeld = false;
    }
    if (s.battleWon) return (await autoKey(g)) || K.Escape;
    const tactic = tacticKey(g, p.keys, true);
    if (tactic) return tactic;
    return (await autoKey(g)) || K.Space;
  };
  let wiped = false;
  let stuck = false;
  try {
    await attackCombat(g, 1, true);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === 'fallen') wiped = true;
    else if (msg === 'never ended' || msg.includes('ran out')) stuck = true;
    else throw e;
  }
  if (wiped || stuck) {
    // The party wiped out, or a fight that would not end: the game as it was before it, the party restored.
    restore(g, before);
    if (wiped) tally.wipes++;
    else tally.stuck++;
    for (let i = 0; i < s.partySize; i++) Object.assign(s.members[i], { hp: s.members[i].maxHp, status: Status.Good });
  }
  const said = p.log.slice(logFrom);
  const quick = !screen && /Quick\s+fight/.test(said);
  tally.mixturesCast += Math.max(0, mixturesBefore - s.mixtures.reduce((a, b) => a + b, 0));
  tally.ammoUsed += Math.max(0, ammoBefore - s.equipment[I.arrows] - s.equipment[I.quarrels]);
  const deaths = recover(stage);
  n++;
  rows.push({
    label: LABEL,
    seed: SEED,
    n,
    stage: stage.name,
    grind,
    monster,
    quick,
    won: !wiped && !stuck,
    wiped,
    stuck,
    keys,
    handBacks,
    why: quick ? null : ((quickFights as { lastQuickWhy?: string | null }).lastQuickWhy ?? null),
    deaths,
    xp: s.members.slice(0, s.partySize).map((m) => m.exp),
    levels: s.members.slice(0, s.partySize).map((m) => m.level),
  });
}

/** A random creature of the stage's, by the game's own dice (seeded). */
const pick = (stage: Stage): string => stage.pool[g.random(0, stage.pool.length - 1)];

const stageEnds: { stage: string; fights: number; grind: number; xp: number[]; levels: number[] }[] = [];
for (const stage of STAGES) {
  arrive(stage);
  for (let k = 0; k < stage.fights; k++) await meet(stage, pick(stage), false);
  let grind = 0;
  if (GRIND)
    while (grind < MOST_GRIND && s.members.slice(0, s.partySize).some((m) => m.level < stage.ready)) {
      await meet(stage, pick(stage), true);
      grind++;
    }
  stageEnds.push({
    stage: stage.name,
    fights: stage.fights,
    grind,
    xp: s.members.slice(0, s.partySize).map((m) => m.exp),
    levels: s.members.slice(0, s.partySize).map((m) => m.level),
  });
}

if (OUT) writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const reasons: Record<string, number> = {};
for (const r of rows) for (const h of r.handBacks) reasons[h] = (reasons[h] ?? 0) + 1;
console.log(
  JSON.stringify({
    label: LABEL,
    seed: SEED,
    rules: RULES,
    quickFights: QUICK,
    fights: rows.length,
    quick: rows.filter((r) => r.quick).length,
    onScreen: rows.filter((r) => !r.quick).length,
    screenKeys: rows.reduce((a, r) => a + r.keys, 0),
    handBacks: reasons,
    ...tally,
    stageEnds,
  }),
);
