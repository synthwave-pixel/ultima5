/**
 * settings.ts
 *
 * The player's settings, kept by the browser apart from the saved game:
 * each character's own (characters.ts), so that people sharing a machine
 * each play as they like; with no character, the machine's.
 */

import { storageKey } from '../brand.ts';
import { INPUT_PACE_NAMES, type InputPace } from '../ui/holds.ts';
import type { Suite } from '../audio/sfxKeys.ts';
import type { Soundtrack } from '../audio/soundtracks.ts';
import { charKey, chosenCharacter } from './characters.ts';
import { kept } from './keyStore.ts';
import { SHADER_NAMES, type ShaderName } from '../shaders/index.ts';
import { KEYBOARDS, type KeyboardLayout } from './keyPlaces.ts';

/** Auto combat's choices, in the order the Pause menu's line turns through them. */
export const AUTO_COMBAT = ['off', 'allies', 'all'] as const;
export type AutoCombat = (typeof AUTO_COMBAT)[number];

export interface Options {
  /**
   * Auto combat: Off; Allies, every turn on the party's side played for the player but the Avatar's (the members, and
   * the creatures summoned or charmed to its side); or All, every turn of the party's until a key is pressed.
   */
  autoCombat: AutoCombat;
  /** Dark bands over the picture, as a CRT showed it. */
  /** Scanlines in the Enhanced interface; Retro keeps its own (pcScanlines). */
  scanlines: boolean;
  /** Scanlines in the Retro interface: on until turned off, as an old monitor showed it. */
  pcScanlines: boolean;
  /**
   * The Shader setting (Appearance), in a game whose looks have shaders of their own (useLookShaders): the picture plain,
   * lined, or seen through one of the screen shaders (../shaders), in place of the two Scanlines settings and one for
   * either interface. A change of look brings the look's own (takeLook), and another can be chosen after.
   */
  shader?: ShaderChoice;
  /**
   * The interface (Gameplay's Interface): Enhanced ('standard', the port's screen and conveniences) or Retro
   * ('original', the 1988 game's screen and its square-by-square play). The values are the looks' old names, kept so
   * saved settings carry over.
   */
  tileSet: TileSet;
  /**
   * The tiles (Appearance's Tiles), one choice for either interface, its frame and dungeon with them: Remastered (Enhanced
   * alone), PC EGA, PC CGA, or another computer's (Apple Color, //e, //c, Sharp X68k, C64).
   */
  tiles: Tiles;
  /**
   * The Music setting: Classical (the default), Electronic or Ambient, or Upgrade (2001), the Upgrade's MIDI. Its
   * effects are effectsChoice's. (Named for the one Sound setting it was, music and effects together; not `sound`:
   * settings of an earlier build carry a `sound` of their own, an on or off.)
   */
  soundChoice: SoundChoice;
  /**
   * The Sound FX setting: the effects made for the music chosen ('match', the default: its suite, or the PC speaker's
   * with Upgrade (2001)), or one of the suites or the PC speaker's whatever the music.
   */
  effectsChoice: EffectsChoice;
  /** The music's level, 0 (Off) to 10 (100%), in tens of percent. */
  musicLevel: number;
  /** The sound effects' level, 0 (Off) to 10 (100%), in tens of percent. */
  effectsLevel: number;
  /** The map over the dungeon view: none, a corner of it, or the whole view. */
  /** The EGA look's map over the dungeon's first-person view: in its corner, over all of it, or none. */
  dungeonMap: DungeonMap;
  /**
   * The Standard look's dungeon (the Map command switches it): the first-person view with the map round the party
   * small beside it, or the whole level's map in the view's place and the first-person view small beside it.
   */
  dungeonView: DungeonView;
  /** The game's rules: Story, Modern or Classic (Rules). */
  rules: Rules;
  /**
   * Snap attacks (named Snap attacks once; the key kept, so a setting carries over), in a fight: X, and walking into a
   * foe, strike without the crosshair - each weapon at the foe walked into,
   * else the nearest it reaches; and after a blow aimed by hand, the hands after it strike the same foe while it stands
   * in their reach. Off, every blow is aimed by hand (walking into a foe, the crosshair starts on it).
   */
  autoAim: boolean;
  /** What the keyboard is: the original's letter commands, or a controller in disguise. */
  input: InputMode;
  /**
   * The Keyboard setting (issue #98): how the game names the keys that stand for a pad's in Controller input - as the
   * browser says the player's keyboard prints them (Auto; the US names where it cannot say), or as a QWERTY or AZERTY
   * keyboard does. The names alone: the pad's keys are read by their place whatever this says (keyPlaces.ts).
   */
  keyboard: KeyboardLayout;
  /** The Pause menu opened at the command prompt when the window loses focus or the page is hidden (the port's). */
  autoPause: boolean;
  /**
   * The Standard look's party panel: a member's state (P, S, D, C) as its letter on the frame beside them, as well as
   * in their name's colour. Off, the colour alone. The EGA look shows the letter in the line, as 1988 did, either way.
   */
  statusLetters: boolean;
  /**
   * The lettering of menus, the log, talk and the party panel, whatever the look (Appearance > Font): SixtyFour, the
   * Modern look's; Legible (Atkinson Hyperlegible Mono) and Dyslexic (OpenDyslexic Mono), set for reading, which the
   * story pages take too; or DOS, the game's own 8-by-8 letters.
   */
  font: FontChoice;
  /**
   * Where a townsman's words are shown (speech.ts, the port's): Play, a panel in the play area, the party and they in
   * sight between it and the menu; Log, the message log, as 1988 had it.
   */
  dialog: Dialog;
  /**
   * Battery saver (the port's): the map rests - its water, its figures, the cursor - once a minute has gone by with
   * nothing pressed, until the next press (screen.ts waitKey). Off, it goes on as ever.
   */
  batterySaver: boolean;
  /**
   * Max input (the ultima3 port's): how soon a held key - a direction above all - repeats, the same on a keyboard, a
   * gamepad and the touch pad (ui/holds.ts INPUT_PACES). Separate presses are never held back.
   */
  maxInput: InputPace;
  /**
   * Smooth motion (the ultima3 port's), in the Modern look: the map slides under the party, and whatever walks glides
   * from its square to the next (ui/glide.ts). Drawing alone: the game moves square by square as ever. The PC (1988)
   * look steps, as 1988 did.
   */
  smoothMotion: boolean;
  /**
   * Snap targets (the port's): in a fight, the foe a snap attack (X, Snap attacks on) would strike marked on the
   * active member's turn, small arrows round it (framebuffer aim); off, it is struck all the same, unmarked.
   */
  snapTargets: boolean;
  /**
   * Quick fights (the port's): an ordinary fight with wandering monsters, out in the open or in a dungeon's corridor,
   * walked into or attacked by them, played out at once unseen by auto combat - its result kept where the party won
   * whole, no one fallen nor below a quarter of their hit points, else the fight begun on the combat screen as ever
   * (quickFights.ts). Off by default, every fight the player's: a tip points to it as the Avatar rises a level
   * (combat.ts blessings).
   */
  quickFights: boolean;
}

/** The Shader setting's choices, in the order its line turns through them: plain, the 2D scanlines, then the shaders. */
export type ShaderChoice = 'Off' | 'Scanlines' | ShaderName;
export const SHADER_CHOICES: readonly ShaderChoice[] = ['Off', 'Scanlines', ...SHADER_NAMES];
/** Those that need no WebGL. */
export const PLAIN_SHADERS: readonly ShaderChoice[] = ['Off', 'Scanlines'];

export type Dialog = 'play' | 'log';
export const DIALOGS: Dialog[] = ['play', 'log'];

/**
 * Letters (named Classic in Settings): every command is a letter, as in 1988. Controller: the
 * keyboard stands in for a pad - WASD or the arrows to walk, Z or Enter
 * for A, X or B for B, C for X, V or Y for Y, those keys by their place
 * on the keyboard whatever its layout prints (keyPlaces.ts) - and the letters are not
 * commands, since everything is reached through the menus.
 */
export type InputMode = 'letters' | 'controller';

/**
 * The game's rules, one setting (Gameplay, and Thine Adventure's question at a character's making):
 *
 * - Classic: 1988's game as the Apple II has it. Poison and hunger kill; a kill's experience is all its striker's;
 *   the last dagger, spear or axe may be thrown away; armour alone soaks a blow; a sleeper wakes as in 1988 and a charm
 *   holds the fight through; dividing and gating in are unbounded, a summoner gating in 1 turn in 32 (the DOS game's
 *   1 in 8); a pass-out frees every possessed member; the mimic's armour 8 (the DOS game's 3).
 * - Modern: eased. Poison stops at 1 hit point and hunger at half the party's; half a kill's experience to each of the living; the last dagger or
 *   spear kept back; 3 added to armour; sleepers wake readily and charms are thrown off - a daemon cast out of the
 *   one it possessed; what a fight breeds bounded; the heavy hitters' blows half their attack to all of it.
 * - Story: as Modern, and more so - the whole of a kill's experience to each of the living, hunger never hurts, and 10 added to armour while the party has food (3, as Modern,
 *   once it has none); a fight allowed less breeding.
 */
export type Rules = 'story' | 'modern' | 'classic';
export const RULES: readonly Rules[] = ['story', 'modern', 'classic'];

/** The eased rules (Story and Modern): sleep, charm, breeding and the rest, as the port has them (combat.ts). */
export const eased = (o: Pick<Options, 'rules'>): boolean => o.rules !== 'classic';

/**
 * What each adds to a member's armour before a blow's roll (combat.ts memberDefence): Classic none, the Apple II's
 * design (armour alone); Modern 3, near what the 1988 DOS game gave everyone whatever they wore, early on; Story 10,
 * while the party is well fed - with no food left, Modern's 3 (armourBonus).
 */
export const ARMOUR_BONUS: Record<Rules, number> = { story: 10, modern: 3, classic: 0 };

/** The rules' armour bonus for a party with `food` rations: Story's falls to Modern's when there are none. */
export const armourBonus = (o: Pick<Options, 'rules'>, food: number): number =>
  o.rules === 'story' && food === 0 ? ARMOUR_BONUS.modern : ARMOUR_BONUS[o.rules];

/**
 * With the eased rules, how many creatures a fight can breed - copies split off, daemons gated in, creatures the
 * party summons, both sides' together; when they are spent nothing more divides or gates in (combat.ts mayBreed).
 * Classic sets no bound.
 */
export const SPAWN_ALLOWANCE: Record<Exclude<Rules, 'classic'>, number> = { story: 6, modern: 12 };

/**
 * With the eased rules, how often each creature a fight begins with may divide; a copy may divide one time fewer
 * than what it split from may (combat.ts mayBreed). Classic sets no bound.
 */
export const ORIGINAL_SPLITS: Record<Exclude<Rules, 'classic'>, number> = { story: 2, modern: 3 };

/**
 * How often, in 256, a summoner gates in a daemon on its turn (combat.ts monsterMagic): Story and Modern 32, 1 in 8,
 * as the DOS game has it - their summoners kept busy, what they breed bounded by the fight's allowance instead
 * (SPAWN_ALLOWANCE); Classic 8, 1 in 32, as the Apple II's MAIN.COMBAT has it ($A1E2: a random byte AND $1F).
 */
export const SUMMON_CHANCE: Record<Rules, number> = { story: 32, modern: 32, classic: 8 };

/** Poison kills (Classic, as in 1988), or takes a member to a single hit point and no further. */
export const poisonKills = (o: Pick<Options, 'rules'>): boolean => o.rules === 'classic';

/**
 * Hunger kills (Classic, as in 1988), or takes each member down to half their hit points and no further (Modern), or
 * never hurts at all (Story) - the food eaten all the same, and a party with none fighting less well fed
 * (armourBonus).
 */
export const starvation = (o: Pick<Options, 'rules'>): 'deadly' | 'damage' | 'harmless' =>
  o.rules === 'classic' ? 'deadly' : o.rules === 'modern' ? 'damage' : 'harmless';

/** A kill's experience to each of the living (the eased rules: combat.ts addExp), rather than all to whoever struck the blow. */
export const balancedXp = (o: Pick<Options, 'rules'>): boolean => o.rules !== 'classic';

/**
 * The last dagger, spear or axe in the party's hands kept back, though it still strikes at arm's length (the eased
 * rules); with the Classic, thrown away as the original has it.
 */
export const keepsLastThrow = (o: Pick<Options, 'rules'>): boolean => o.rules !== 'classic';

/** How the dungeon's map shows over the first-person view. */
export type DungeonMap = 'off' | 'small' | 'full';

/** The Standard look's dungeon: the first-person view, or the whole level's map (dungeonMap.ts). */
export type DungeonView = 'mini' | 'full';

/** The music's soundtracks (audio/soundtracks.ts): Classical, Electronic, Remastered, Original. */
export type MusicVoice = Soundtrack;
/** The Music setting's choices, in the order its line turns through them. */
export const SOUND_CHOICES = ['classical', 'electronic', 'ambient', 'upgrade'] as const;
export type SoundChoice = (typeof SOUND_CHOICES)[number];
/** The soundtrack a Music choice plays (Ambient is the Remastered's, Upgrade (2001) the Original's). */
export function soundtrackOf(c: SoundChoice): Soundtrack {
  return c === 'ambient' ? 'remastered' : c === 'upgrade' ? 'original' : c;
}
/** The Sound FX setting's choices, in the order its line turns through them. */
export const EFFECTS_CHOICES = ['match', 'classical', 'electronic', 'ambient', 'speaker'] as const;
export type EffectsChoice = (typeof EFFECTS_CHOICES)[number];
/** The effects the settings play: a suite (audio/sfxKeys.ts), or the PC speaker's ('original') - matched, the music's own. */
export function effectsOf(o: Pick<Options, 'soundChoice' | 'effectsChoice'>): Suite | 'original' {
  if (o.effectsChoice === 'speaker') return 'original';
  if (o.effectsChoice !== 'match') return o.effectsChoice;
  return o.soundChoice === 'upgrade' ? 'original' : o.soundChoice;
}
/** What the Audio lines say, in a game's own words where they differ from Ultima V's: a Music choice's note, the Music level's, a Sound FX choice's. */
export interface AudioWords {
  sound?: Partial<Record<SoundChoice, string>>;
  music?: string;
  effects?: Partial<Record<EffectsChoice, string>>;
}
/** The game's own words for the Audio lines (useAudioWords); none, Ultima V's. */
let audioWords: AudioWords = {};
/** The Audio lines' words this game says otherwise than Ultima V (its entry's, as useLooks); null, Ultima V's. */
export function useAudioWords(words: AudioWords | null): void {
  audioWords = words ?? {};
}
/** What the game's Music line says of choice `c` in its own words; undefined for Ultima V's (menu.ts). */
export function soundNote(c: SoundChoice): string | undefined {
  return audioWords.sound?.[c];
}
/** What the game's Music level line says in its own words; undefined for Ultima V's (menu.ts). */
export function musicNote(): string | undefined {
  return audioWords.music;
}
/** What the game's Sound FX line says of choice `c` in its own words; undefined for Ultima V's (menu.ts). */
export function effectsNote(c: EffectsChoice): string | undefined {
  return audioWords.effects?.[c];
}
/** The Music choice a soundtrack of an earlier build's Music setting becomes. */
const CHOICE_OF: Record<string, SoundChoice> = {
  classical: 'classical',
  electronic: 'electronic',
  remastered: 'ambient',
  original: 'upgrade',
};
/** The mixer's steps: a level is 0 to LEVELS, each a tenth. */
export const LEVELS = 10;

/** A level's gain: on a curve (the square), so that each step sounds like a step. */
export function levelGain(level: number): number {
  return (level / LEVELS) ** 2;
}
export type TileSet = 'standard' | 'original';

/**
 * The Standard look's tiles, as the ultima3 port offers its sets. Modern PC: the original land out in the world, its
 * shores and edges still drawn from the map, and the original actors and furniture lifted onto it (originals.ts); the
 * towns' floors and walls and the buildings the Standard look's. PC EGA: the player's own tiles as the 1988 PC game
 * drew them, each whole on black, in the Modern look's screen (egaTiles.ts). PC CGA: the 1988 PC game's tiles for a
 * CGA card, from its TILES.4, shipped as a sheet (sheetArt.ts CGA_SHEET). And Ultima V's own tiles from the other
 * computers it was made for, tile by tile on black: Apple Color, the Apple II's in its six colours (appleArt.ts);
 * Apple //e and Apple //c, the same on a green and a white monitor; Sharp Shukumei, the Japanese X68000 release's in
 * gentler colours, and Sharp Senshi, the same in the machine's own eight (#33: the halves of its title); C64,
 * the Commodore 64's (sheetArt.ts). Remastered (once Modern PC; 'modern-pc') is the Enhanced interface's alone: Retro
 * (tileSet 'original') offers the rest (PcTiles). Upgrade VGA ('pc-vga'): a fan-made VGA upgrade's tiles, for a game
 * that has one and offers it (useLooks) - not one of Ultima V's nine (TILES), which never offers it.
 */
export type Tiles = 'modern-pc' | 'pc-ega' | 'pc-cga' | 'pc-vga' | 'apple2' | 'apple2e' | 'apple2c' | 'x68k' | 'x68k-original' | 'c64';
/** Ultima V's nine looks, the ones it offers. */
export const TILES: readonly Tiles[] = ['modern-pc', 'pc-ega', 'pc-cga', 'apple2', 'apple2e', 'apple2c', 'x68k', 'x68k-original', 'c64'];
/** Every look a game may offer (useLooks): Ultima V's nine and Upgrade VGA. A saved look is kept if it is one of these. */
export const ALL_TILES: readonly Tiles[] = [...TILES, 'pc-vga'];
/** The Retro interface's tiles: every set but Remastered, which is drawn for the Enhanced screen alone. */
export type PcTiles = Exclude<Tiles, 'modern-pc'>;
/** Ultima V's Retro tiles: its nine but Remastered. */
export const PC_TILES: readonly PcTiles[] = ['pc-ega', 'pc-cga', 'apple2', 'apple2e', 'apple2c', 'x68k', 'x68k-original', 'c64'];

/** The looks the game offers, as its entry sets them (useLooks): Ultima V's nine unless it says otherwise. */
let offered: readonly Tiles[] = TILES;
/** What the game says of its looks on Appearance's Look line, where it says other than Ultima V (useLooks). */
let notes: Partial<Record<Tiles, string>> = {};

/**
 * The Looks this game offers in Appearance (its entry's, as useSaves and useGameSpec are): a port whose art is not
 * yet made offers fewer - the Ultima IV port PC EGA alone until its Remastered is baked; and what its Look line says
 * of each, where the game's own words differ from Ultima V's (`ownNotes`, lookNote). Null, Ultima V's nine and words.
 */
export function useLooks(looks: readonly Tiles[] | null, ownNotes: Partial<Record<Tiles, string>> = {}): void {
  offered = looks ?? TILES;
  notes = looks ? ownNotes : {};
}

/** What the game's Look line says of look `t` in its own words (useLooks); undefined for Ultima V's (menu.ts). */
export function lookNote(t: Tiles): string | undefined {
  return notes[t];
}

/** The looks offered under the interface `tileSet`: Retro never Remastered, which is drawn for the Enhanced screen. */
export function looksOffered(tileSet: TileSet): readonly Tiles[] {
  return tileSet === 'standard' ? offered : offered.filter((t) => t !== 'modern-pc');
}

export const TILES_NAMES: Record<Tiles, string> = {
  'modern-pc': 'Remastered',
  'pc-ega': 'PC EGA',
  'pc-cga': 'PC CGA',
  'pc-vga': 'Upgrade VGA',
  apple2: 'Apple Color',
  apple2e: 'Apple //e',
  apple2c: 'Apple //c',
  x68k: 'Sharp Shukumei',
  'x68k-original': 'Sharp Senshi',
  c64: 'C64',
};

/** The settings in use with no character: a fresh machine's, or the last character's once they are deleted. */
export const SETTINGS_KEY = storageKey('settings');

/** Where the settings in use are kept: the chosen character's, or the machine's with none chosen. */
function settingsKey(): string {
  const id = chosenCharacter();
  return id === null ? SETTINGS_KEY : charKey(id, 'settings');
}

/** The fonts the lettering may be set in (Options.font). */
export type FontChoice = 'sixtyfour' | 'legible' | 'dyslexic' | 'dos';
export const FONTS: FontChoice[] = ['sixtyfour', 'legible', 'dyslexic', 'dos'];

/**
 * What the Gameplay and Appearance lines say, in a game's own words where they differ from Ultima V's (as AudioWords
 * the Audio lines'): each Rules choice's note, the Interface line's under Enhanced ('standard') and Retro
 * ('original'), the Status letters line's, each Font's.
 */
export interface SettingWords {
  rules?: Partial<Record<Rules, string>>;
  interface?: Partial<Record<TileSet, string>>;
  statusLetters?: string;
  font?: Partial<Record<FontChoice, string>>;
}
/** The game's own words for the settings' notes (useSettingWords); none, Ultima V's. */
let ownSettingWords: SettingWords = {};
/** The settings' notes this game says otherwise than Ultima V (its entry's, as useAudioWords); null, Ultima V's. */
export function useSettingWords(words: SettingWords | null): void {
  ownSettingWords = words ?? {};
}
/** The game's own words for the settings' notes, where it gives them; empty for Ultima V's (menu.ts). */
export function settingWords(): SettingWords {
  return ownSettingWords;
}

export const DEFAULTS: Options = {
  autoCombat: 'off',
  scanlines: false,
  pcScanlines: true,
  tileSet: 'standard',
  tiles: 'modern-pc',
  soundChoice: 'classical',
  effectsChoice: 'match',
  musicLevel: 6,
  effectsLevel: 8,
  dungeonMap: 'small',
  dungeonView: 'mini',
  rules: 'modern',
  autoAim: true,
  input: 'controller',
  keyboard: 'auto',
  autoPause: false,
  statusLetters: false,
  font: 'sixtyfour',
  dialog: 'play',
  batterySaver: false,
  snapTargets: true,
  maxInput: 'medium',
  smoothMotion: true,
  quickFights: false,
};

/** What settings kept by an earlier build may carry besides the Options they became. */
type Saved = Omit<Partial<Options>, 'autoCombat'> & {
  autoCombat?: AutoCombat | boolean;
  sound?: boolean;
  music?: boolean;
  /** The effects set (Standard, Original) and the soundtrack, before they were one Sound setting (and then two again). */
  soundSet?: string;
  musicVoice?: string;
  autoAimY?: boolean;
  notes?: boolean;
};

/**
 * Settings as kept by this or an earlier build - the browser's, or a game's exported file - made what Options are
 * now: old names carried over, a value this build has not dropped (to be the default's). What is not there stays not
 * there, so a file's settings laid over a character's change only what they say.
 */
export function normaliseOptions(from: Saved): Partial<Options> {
  const saved = { ...from };
  // Settings from when Auto combat was on or off: on was every turn of the party's (All).
  if (typeof saved.autoCombat === 'boolean') saved.autoCombat = saved.autoCombat ? 'all' : 'off';
  if (saved.autoCombat !== undefined && !AUTO_COMBAT.includes(saved.autoCombat)) delete saved.autoCombat;
  // Clues are always noted now: the setting that could stop it is gone.
  delete saved.notes;
  // Settings from when it was Y's alone.
  if (saved.autoAimY !== undefined && saved.autoAim === undefined) saved.autoAim = saved.autoAimY;
  delete saved.autoAimY;
  // Settings from before the sound sets: effects off stays off.
  if (saved.sound === false && !saved.soundSet) saved.effectsLevel = 0;
  delete saved.sound;
  // Settings from before the mixer: Music Off is a level of 0; Sound FX Off (a set of 'off') is a level of 0.
  if (saved.music === false && saved.musicLevel === undefined) saved.musicLevel = 0;
  delete saved.music;
  if (saved.soundSet === 'off' && saved.effectsLevel === undefined) saved.effectsLevel = 0;
  // A level whole and within the steps; one that is no number is the default's.
  for (const key of ['musicLevel', 'effectsLevel'] as const) {
    const n: unknown = saved[key];
    if (n === undefined) continue;
    if (typeof n === 'number' && Number.isFinite(n)) saved[key] = Math.max(0, Math.min(LEVELS, Math.round(n)));
    else delete saved[key];
  }
  // The soundtrack of an earlier build's Music setting is the Music now; the effects set it had beside it (Standard's
  // chip voices, long gone, or Original) is dropped, the effects matched. A choice this build does not have is the default's.
  if (saved.soundChoice === undefined && typeof saved.musicVoice === 'string' && CHOICE_OF[saved.musicVoice])
    saved.soundChoice = CHOICE_OF[saved.musicVoice];
  delete saved.musicVoice;
  delete saved.soundSet;
  if (saved.soundChoice !== undefined && !SOUND_CHOICES.includes(saved.soundChoice)) delete saved.soundChoice;
  if (saved.effectsChoice !== undefined && !EFFECTS_CHOICES.includes(saved.effectsChoice)) delete saved.effectsChoice;
  // The rules one setting now (Rules): what the six it replaced said is dropped, and the default's taken. A value this
  // build does not have would give a member's defence no bonus at all, as NaN.
  const old = saved as Record<string, unknown>;
  for (const key of ['poison', 'effects', 'starvation', 'balancedXp', 'throwing', 'combat']) delete old[key];
  if (saved.rules !== undefined && !RULES.includes(saved.rules)) delete saved.rules;
  // A set this build does not have (Modern U3, gone 2026-09-30): the default. One a game offers not (useLooks) is put
  // to its first when loaded (lookOffered).
  if (saved.tiles !== undefined && !ALL_TILES.includes(saved.tiles)) delete saved.tiles;
  // Outlines no setting now (2026-11-14): Remastered's people and creatures always have them.
  delete (saved as Record<string, unknown>).outlines;
  // (Read before pcScanlines and tiles are filled in below for a record that lacks them.)
  const sawLook = (['tileSet', 'tiles', 'scanlines', 'pcScanlines'] as const).some((k) => saved[k] !== undefined);
  // One Tiles setting now, for either interface (2026-11-14): a player on Retro keeps the set they see (once their
  // PC (1988) look's own choice), and Retro never has Remastered - PC EGA, the set it is drawn from, in its place.
  const pcTiles = (saved as Record<string, unknown>).pcTiles as PcTiles | undefined;
  delete (saved as Record<string, unknown>).pcTiles;
  if (saved.tileSet === 'original') {
    if (pcTiles !== undefined && PC_TILES.includes(pcTiles)) saved.tiles = pcTiles;
    if (saved.tiles === undefined || saved.tiles === 'modern-pc') saved.tiles = 'pc-ega';
  }
  if (saved.keyboard !== undefined && !KEYBOARDS.includes(saved.keyboard)) delete saved.keyboard;
  if (saved.dialog !== undefined && !DIALOGS.includes(saved.dialog)) delete saved.dialog;
  if (saved.batterySaver !== undefined && typeof saved.batterySaver !== 'boolean') delete saved.batterySaver;
  if (saved.snapTargets !== undefined && typeof saved.snapTargets !== 'boolean') delete saved.snapTargets;
  if (saved.maxInput !== undefined && !INPUT_PACE_NAMES.includes(saved.maxInput)) delete saved.maxInput;
  if (saved.smoothMotion !== undefined && typeof saved.smoothMotion !== 'boolean') delete saved.smoothMotion;
  if (saved.quickFights !== undefined && typeof saved.quickFights !== 'boolean') delete saved.quickFights;
  // Settings from when one Scanlines served both looks: a player already in the PC (1988) look keeps what they
  // see; the rest find them on there the first time they switch.
  if (saved.pcScanlines === undefined && saved.tileSet === 'original') saved.pcScanlines = saved.scanlines ?? DEFAULTS.scanlines;
  // Settings from before Shader: the player goes on seeing what they saw, scanlined or not (the owner's, 2026-12-25),
  // until they change it or the look. Settings that say nothing of the look say nothing of its shader.
  if (saved.shader !== undefined && !SHADER_CHOICES.includes(saved.shader)) delete saved.shader;
  if (lookShaders && saved.shader === undefined && sawLook) saved.shader = scanlinesSeen({ ...DEFAULTS, ...(saved as Partial<Options>) });
  // Settings from before Font: a player in the PC (1988) look keeps its letters, the game's own (DOS).
  if (saved.font !== undefined && !FONTS.includes(saved.font)) delete saved.font;
  if (saved.font === undefined && saved.tileSet === 'original') saved.font = 'dos';
  return saved as Partial<Options>;
}

/** A game's looks and their shaders (useLookShaders). */
export interface LookShaders {
  /** The shader each look starts with. */
  starts: Readonly<Record<Tiles, ShaderChoice>>;
  /** The looks that were scanlined whatever the settings said, before there was a Shader setting (scanlinesSeen). */
  lined: readonly Tiles[];
}
let lookShaders: LookShaders | null = null;

/** The game's looks have shaders of their own (its entry's), and Appearance a Shader line; null, the two Scanlines settings. */
export function useLookShaders(of: LookShaders | null): void {
  lookShaders = of;
}

/** Whether the game has the Shader setting. */
export const hasShaders = (): boolean => lookShaders !== null;

/** What the two Scanlines settings show: always lined under some looks, else as the interface's own says. */
function scanlinesSeen(o: Options): 'Off' | 'Scanlines' {
  const on = lookShaders?.lined.includes(o.tiles) || (o.tileSet === 'standard' ? o.scanlines : o.pcScanlines);
  return on ? 'Scanlines' : 'Off';
}

/** What the picture is seen through: the Shader setting (the look's own where none is kept), or the Scanlines settings'. */
export function shaderOf(o: Options): ShaderChoice {
  return lookShaders ? (o.shader ?? lookShaders.starts[o.tiles]) : scanlinesSeen(o);
}

/** Look `tiles` taken up, its own shader with it; the look in use already, nothing changed. */
export function takeLook(o: Options, tiles: Tiles): void {
  if (o.tiles === tiles) return;
  o.tiles = tiles;
  if (lookShaders) o.shader = lookShaders.starts[tiles];
}

/**
 * The saved settings over the defaults (storage may be missing or refuse): the chosen character's - or, where they
 * have none kept yet, the machine's.
 */
export function loadOptions(): Options {
  try {
    const raw = kept()?.getItem(settingsKey()) ?? kept()?.getItem(SETTINGS_KEY);
    if (raw) return lookOffered({ ...DEFAULTS, ...normaliseOptions(JSON.parse(raw) as Saved) });
  } catch {
    // Private windows and blocked storage: the defaults will do.
  }
  return lookOffered({ ...DEFAULTS });
}

/** A look the game does not offer (useLooks) under the interface chosen: its first in its place. Ultima V's, kept. */
function lookOffered(o: Options): Options {
  const looks = looksOffered(o.tileSet);
  if (!looks.includes(o.tiles)) takeLook(o, looks[0]);
  return o;
}

export function saveOptions(o: Options): void {
  try {
    kept()?.setItem(settingsKey(), JSON.stringify(o));
  } catch {
    // Nowhere to keep them; they last the session.
  }
}
