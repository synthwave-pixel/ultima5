import { describe, expect, it } from 'vitest';
import { FIGURES, HAIR, PEOPLE_SKIN, TRADE_FIGURE } from '../src/game/appearance.ts';
import { PRESETS as kept, preset as keptPreset } from '../src/game/companions.ts';
import { COMPANION_FIGURES, PRESETS, preset, presetLook } from '../src/game/companionLooks.ts';

/**
 * The companions' colours (companionLooks.ts), apart from the Ultima V-typed companions.ts so another game can dress
 * its own people in them - each look as it was before the move: hair, main and trim, for a mage and for anyone else.
 */
const LOOKS: Record<string, [number[], number[]]> = {
  Mariah: [
    [4, 9, 13],
    [0, 9, 13],
  ],
  Iolo: [
    [5, 3, 5],
    [0, 3, 5],
  ],
  Geoffrey: [
    [2, 1, 3],
    [0, 1, 3],
  ],
  Jaana: [
    [6, 5, 2],
    [0, 5, 2],
  ],
  Julia: [
    [3, 2, 1],
    [0, 2, 1],
  ],
  Dupre: [
    [1, 10, 3],
    [0, 10, 3],
  ],
  Shamino: [
    [2, 13, 5],
    [0, 13, 5],
  ],
  Katrina: [
    [1, 15, 2],
    [0, 15, 2],
  ],
  Gwenno: [
    [1, 12, 3],
    [0, 12, 3],
  ],
  Johne: [
    [5, 14, 10],
    [0, 14, 10],
  ],
  Sentri: [
    [4, 7, 13],
    [0, 7, 13],
  ],
  Gorn: [
    [6, 2, 1],
    [0, 2, 1],
  ],
  Maxwell: [
    [3, 8, 1],
    [0, 8, 1],
  ],
  Toshi: [
    [4, 9, 3],
    [0, 9, 3],
  ],
  Saduj: [
    [4, 15, 1],
    [0, 15, 1],
  ],
};
const MAGE = 'M'.charCodeAt(0);
const FIGHTER = 'F'.charCodeAt(0);
const parts = (a: { hair: number; main: number; trim: number }): number[] => [a.hair, a.main, a.trim];

describe("the companions' colours, apart", () => {
  it('give the companions skins of many shades', () => {
    expect(new Set(Object.values(PRESETS).map((p) => p[3])).size).toBeGreaterThanOrEqual(6);
  });

  it('are the same presets companions.ts gives', () => {
    expect(kept).toBe(PRESETS);
    expect(keptPreset).toBe(preset);
    expect(Object.keys(PRESETS).sort()).toEqual(Object.keys(LOOKS).sort());
  });

  it('dress each companion in their colours, their hair where their figure shows hair (a mage)', () => {
    for (const [name, [mage, other]] of Object.entries(LOOKS)) {
      // Ultima IV's eight by their own figure, whatever their trade; the rest by their trade's.
      const own = COMPANION_FIGURES[name];
      const bare = own ? FIGURES.find((f) => f.name === own)!.hairShows : undefined;
      expect(parts(preset(name, MAGE)), name).toEqual(bare === undefined ? mage : bare ? mage : other);
      expect(parts(preset(name, FIGHTER)), name).toEqual(bare === undefined ? other : bare ? mage : other);
      expect(preset(name, MAGE).skin).toBe(PRESETS[name][3]);
      expect(preset(name, FIGHTER).skin).toBe(PRESETS[name][3]);
      expect(presetLook(name, true)).toEqual(preset(name, MAGE));
      expect(presetLook(name, false)).toEqual(preset(name, FIGHTER));
    }
    expect(presetLook('Mariah', true).hair).toBe(HAIR.findIndex((h) => h.name === 'black'));
  });

  it('gives a name with no preset the people’s skin and the figure as drawn', () => {
    expect(presetLook('Nobody', true)).toEqual({ figure: TRADE_FIGURE, skin: PEOPLE_SKIN, hair: 0, main: 0, trim: 0 });
  });

  it("dresses Ultima IV's eight as they begin in the figure of their Ultima IV class, the rest in their trade's", () => {
    const figure = (name: string): number => FIGURES.findIndex((f) => f.name === name);
    const classes: Record<string, string> = {
      Mariah: 'Mage',
      Iolo: 'Bard',
      Geoffrey: 'Fighter',
      Jaana: 'Druid',
      Julia: 'Tinker',
      Dupre: 'Paladin',
      Shamino: 'Ranger',
      Katrina: 'Shepherd',
    };
    expect(COMPANION_FIGURES).toEqual(classes);
    for (const name of Object.keys(PRESETS)) {
      const look = presetLook(name, false);
      expect(look.figure, name).toBe(classes[name] ? figure(classes[name]) : TRADE_FIGURE);
    }
  });

  it("shows their hair as their own figure shows it, else as their trade's does", () => {
    const hairShows = (name: string): boolean => FIGURES.find((f) => f.name === name)!.hairShows;
    const preset0 = (name: string): number =>
      Math.max(
        0,
        HAIR.findIndex((h) => h.name === PRESETS[name][2]),
      );
    // Their own figure decides, whatever the trade's would: Katrina the shepherd's bare head, Shamino the ranger's helm.
    expect(presetLook('Katrina', false).hair).toBe(preset0('Katrina'));
    expect(presetLook('Shamino', true).hair).toBe(0);
    expect(presetLook('Mariah', false).hair).toBe(preset0('Mariah'));
    // The rest by their trade's figure: a fighter's plate keeps its helm, a mage's head is bare.
    const [M, B, F] = ['M', 'B', 'F'].map((c) => c.charCodeAt(0));
    expect(preset('Gwenno', M)).toEqual(presetLook('Gwenno', hairShows('Mage')));
    expect(preset('Gwenno', B)).toEqual(presetLook('Gwenno', hairShows('Bard')));
    expect(preset('Sentri', F)).toEqual(presetLook('Sentri', hairShows('Fighter')));
    expect([hairShows('Mage'), hairShows('Bard'), hairShows('Fighter')]).toEqual([true, false, false]);
  });
});
