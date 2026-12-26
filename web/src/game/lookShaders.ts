/**
 * lookShaders.ts
 *
 * The shader each of Ultima V's looks starts with (Appearance's Shader; settings.ts useLookShaders), as Ultima IV's
 * v1.0.18 has them (after Ultima III's tile sets, the owner's 2026-12-25 and 2026-12-26): a colour monitor's mask for
 * the Apple's and the EGA's colours, an LCD for the CGA's four, a Trinitron's stripes for the rest, Remastered's too.
 * The Sharp looks' are a guess, Ultima IV never showing them. A change of look brings its own; the player may choose
 * another after. No look of Ultima V's was always scanlined, so a player from before goes on seeing what their
 * Scanlines setting showed.
 */

import type { LookShaders } from './settings.ts';

export const U5_LOOK_SHADERS: LookShaders = {
  starts: {
    'modern-pc': 'Aperture grille',
    'pc-ega': 'Hyllian CRT',
    'pc-cga': 'Sameboy LCD',
    // (Ultima IV's Upgrade alone: a saved look Ultima V has not is put to its first, with that look's shader.)
    'pc-vga': 'Soft glow',
    apple2: 'Hyllian CRT',
    apple2e: 'Aperture grille',
    apple2c: 'Aperture grille',
    x68k: 'Aperture grille',
    'x68k-original': 'Aperture grille',
    c64: 'Aperture grille',
  },
  lined: [],
};
