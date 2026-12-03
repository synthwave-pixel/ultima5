/**
 * keyPlaces.ts
 *
 * The keyboard as a pad (Controller input, input.ts asPad) is a cluster of keys under the left hand - W A S D, Z X C
 * V, Q and E, B and Y, / and . and [ ] - and it is the cluster's place that matters, not what its keys print: a French
 * player's AZERTY keyboard types Z Q S D where a US one types W A S D (issue #98), a German's QWERTZ swaps Y and Z.
 * So in Controller input the browser's KeyboardEvent.code - the key's place, named for what it types on a US
 * keyboard - is what the pad reads (screen.ts placedKey), and every layout has the same cluster.
 *
 * What the game calls those keys (Help's keyboard page, a setting's note) is the other half: the Keyboard setting
 * (Auto, QWERTY, AZERTY) names each place as that keyboard prints it. Auto asks the browser
 * (navigator.keyboard.getLayoutMap: Chromium's, the desktop app's), again whenever the window comes back, a layout
 * being something a player may switch on the fly; where there is no asking (Firefox, Safari, a phone), the US names.
 */

/** The Keyboard setting: the browser's layout where it says (Auto), or one named. */
export type KeyboardLayout = 'auto' | 'qwerty' | 'azerty';
export const KEYBOARDS: readonly KeyboardLayout[] = ['auto', 'qwerty', 'azerty'];
export const KEYBOARD_NAMES: Record<KeyboardLayout, string> = { auto: 'Auto', qwerty: 'QWERTY', azerty: 'AZERTY' };

/**
 * The pad's keys by place (KeyboardEvent.code), each the character it types on a US keyboard - what asPad was written
 * for. The space bar is the same place everywhere, and the arrows, Enter and Escape are named by the browser alike in
 * every layout: none of them need it.
 */
const PAD_PLACES: Readonly<Record<string, string>> = {
  KeyW: 'w',
  KeyA: 'a',
  KeyS: 's',
  KeyD: 'd',
  KeyZ: 'z',
  KeyX: 'x',
  KeyB: 'b',
  KeyC: 'c',
  KeyQ: 'q',
  KeyV: 'v',
  KeyY: 'y',
  KeyE: 'e',
  Slash: '/',
  Period: '.',
  BracketLeft: '[',
  BracketRight: ']',
};

/** The key a pad's place stands for, as a US keyboard types it (lower case); 0 for a key that is none of the pad's. */
export function padKeyAt(code: string): number {
  const c = PAD_PLACES[code];
  return c === undefined ? 0 : c.charCodeAt(0);
}

/**
 * A French AZERTY keyboard's places that print otherwise than a US keyboard's, among the pad's and their neighbours:
 * the A and Q swapped, the Z and W, the M moved to where a US ; is, and the punctuation along the bottom row.
 */
const AZERTY: Readonly<Record<string, string>> = {
  KeyQ: 'a',
  KeyW: 'z',
  KeyA: 'q',
  KeyZ: 'w',
  KeyM: ',',
  Semicolon: 'm',
  Comma: ';',
  Period: ':',
  Slash: '!',
  BracketLeft: '^',
  BracketRight: '$',
};

/** What the browser last said each place types (Auto), or null where it cannot say. */
let learned: ReadonlyMap<string, string> | null = null;

/** Enough of `navigator` to ask it the layout: the Keyboard API, where the browser has it. */
export interface LayoutSource {
  keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> };
}

/**
 * Ask the browser what each key types (the Keyboard setting's Auto), for the names; called at start and whenever the
 * window has the focus again. No API, or one that refuses (a page in a frame), leaves the US names.
 */
export async function learnLayout(from: LayoutSource): Promise<void> {
  try {
    const map = await from.keyboard?.getLayoutMap?.();
    learned = map ? new Map(map) : null;
  } catch {
    learned = null;
  }
}

/** Whether the game's letters draw `c`: printable ASCII, and one character of it. */
const drawn = (c: string | undefined): c is string => c !== undefined && /^[\x21-\x7e]$/.test(c);

/**
 * The name of the key at place `code` (KeyboardEvent.code) on keyboard `layout`, as its keycap prints it (upper
 * case): AZERTY's KeyW is Z. Auto, the browser's word for it where it gave one the game can draw; else the US name.
 */
export function keyLabel(layout: KeyboardLayout, code: string): string {
  const us = PAD_PLACES[code] ?? '';
  const said = layout === 'azerty' ? AZERTY[code] : layout === 'auto' ? learned?.get(code) : undefined;
  return (drawn(said) ? said : us).toUpperCase();
}
