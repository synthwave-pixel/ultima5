import { describe, expect, it } from 'vitest';
import {
  DEFAULT_APPEARANCE,
  FIGURES,
  HAIR,
  HUES,
  PEOPLE_SKIN,
  SKIN,
  companionLookFromSave,
  companionLookToSave,
  customisable,
  figureBase,
  offeredFigures,
  placeFigures,
  TRADE_FIGURE,
  randomAppearance,
  validAppearance,
} from '../src/game/appearance.ts';
import { parseSave, restore, serialize } from '../src/game/ultima5Saves.ts';
import { newGame } from './helpers.ts';

describe("the Avatar's appearance", () => {
  it('offers Ultima V’s five figures and its fighter, eight skins, eight hair colours and fifteen colours for the clothes, each besides the default', () => {
    expect(offeredFigures().map((k) => [FIGURES[k].name, FIGURES[k].base])).toEqual([
      ['Paladin', 0x14c],
      ['Mage', 0x140],
      ['Bard', 0x144],
      ['Jester', 0x158],
      ['Shepherd', 0x150],
      ['Fighter', 0x148],
    ]);
    expect(SKIN).toHaveLength(8);
    expect(HAIR.map((h) => h.name)).toEqual(['default', 'blonde', 'brown', 'brunette', 'black', 'white', 'auburn', 'green', 'purple']);
    expect(HAIR[0].ramp).toBeNull();
    expect(HUES).toEqual([null, 0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 'white', 'grey', 'black']);
    expect(DEFAULT_APPEARANCE).toEqual({ figure: 0, skin: PEOPLE_SKIN, hair: 0, main: 0, trim: 0 });
  });

  it('takes a damaged or missing appearance as the default, and a good one as it is', () => {
    expect(validAppearance(undefined)).toEqual(DEFAULT_APPEARANCE);
    expect(validAppearance({ figure: -1, skin: 0, hair: 0, main: 0, trim: 0 })).toEqual(DEFAULT_APPEARANCE);
    expect(validAppearance({ figure: 2, skin: 99, hair: 0, main: 0, trim: 0 })).toEqual(DEFAULT_APPEARANCE);
    const a = { figure: 2, skin: 7, hair: 6, main: 12, trim: 1 };
    expect(validAppearance(a)).toEqual(a);
  });

  it("takes a look naming a figure this copy lacks (a newer copy's) as the Fighter, the rest kept", () => {
    expect(validAppearance({ figure: 99, skin: 1, hair: 2, main: 3, trim: 4 })).toEqual({ figure: 0, skin: 1, hair: 2, main: 3, trim: 4 });
  });

  it('keeps a look naming a figure listed but not drawn here, and draws it as the Fighter', () => {
    const druid = FIGURES.findIndex((f) => f.name === 'Druid');
    expect(validAppearance({ figure: druid, skin: 1, hair: 2, main: 3, trim: 4 }).figure).toBe(druid);
    expect(figureBase(druid)).toBe(0x14c);
  });

  it("takes a companion's trade's figure (-1) for a companion's alone, and theirs for anything else wrong", () => {
    const trade = { figure: TRADE_FIGURE, skin: 1, hair: 2, main: 3, trim: 4 };
    expect(validAppearance(trade, true)).toEqual(trade);
    expect(validAppearance(trade)).toEqual(DEFAULT_APPEARANCE);
    expect(validAppearance({ ...trade, figure: 99 }, true)).toEqual(trade);
    expect(validAppearance({ ...trade, figure: -2 }, true)).toEqual({ ...DEFAULT_APPEARANCE, figure: TRADE_FIGURE });
    expect(validAppearance(undefined, true)).toEqual({ ...DEFAULT_APPEARANCE, figure: TRADE_FIGURE });
    expect(validAppearance({ ...trade, figure: 2 }, true).figure).toBe(2);
  });

  it("offers a shared figure once the game has drawn it, at its place in the list, Ultima V's unchanged", () => {
    const before = FIGURES.map((f) => ({ ...f }));
    const robes = FIGURES.findIndex((f) => f.name === 'Robes');
    expect(offeredFigures()).not.toContain(robes);
    placeFigures({ Robes: 0x400 });
    try {
      expect(offeredFigures()).toContain(robes);
      expect(figureBase(robes)).toBe(0x400);
      expect(FIGURES.filter((f) => f.name !== 'Robes')).toEqual(before.filter((f) => f.name !== 'Robes'));
    } finally {
      delete (FIGURES[robes] as { base?: number }).base;
    }
  });

  it('rolls an appearance within the ranges, a figure the game offers', () => {
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const a = randomAppearance((lo, hi) => lo + (n++ % (hi - lo + 1)));
      expect(validAppearance(a)).toEqual(a);
      expect(offeredFigures()).toContain(a.figure);
    }
  });

  it("rolls a companion's figure among their trade's and those offered", () => {
    const seen = new Set<number>();
    for (let lo = 0; lo <= offeredFigures().length; lo++) seen.add(randomAppearance((a, b) => Math.min(b, a + lo), true).figure);
    expect([...seen].sort((a, b) => a - b)).toEqual([TRADE_FIGURE, ...offeredFigures()]);
  });

  it("reads a companion's look saved before the shared figures as their trade's, and one saved since as chosen", () => {
    const made = { figure: 0, skin: 1, hair: 2, main: 3, trim: 4 };
    expect(companionLookFromSave(made)).toEqual({ ...made, figure: TRADE_FIGURE });
    expect(companionLookFromSave(companionLookToSave(made))).toEqual(made);
    const trade = { ...made, figure: TRADE_FIGURE };
    expect(companionLookFromSave(JSON.parse(JSON.stringify(companionLookToSave(trade))))).toEqual(trade);
  });

  it("keeps a companion's chosen figure through a save, and an old save's companions in their trade's", () => {
    const { g } = newGame();
    g.companionLooks.set('Iolo', { figure: 0, skin: 1, hair: 2, main: 3, trim: 4 });
    g.companionLooks.set('Shamino', { figure: TRADE_FIGURE, skin: 2, hair: 0, main: 5, trim: 6 });
    const d = parseSave(JSON.stringify(serialize(g)));
    const { g: h } = newGame();
    restore(h, d);
    expect(h.companionLooks).toEqual(g.companionLooks);
    d.companions = { Iolo: { figure: 0, skin: 1, hair: 2, main: 3, trim: 4 } };
    restore(h, d);
    expect(h.companionLooks.get('Iolo')!.figure).toBe(TRADE_FIGURE);
  });

  it('is customisable only in the Standard look with the Modern PC tiles', () => {
    const { g } = newGame();
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc' });
    expect(customisable(g)).toBe(true);
    g.options.tiles = 'apple2';
    expect(customisable(g)).toBe(false);
    Object.assign(g.options, { tileSet: 'original', tiles: 'modern-pc' });
    expect(customisable(g)).toBe(false);
  });

  it('is saved with the game and restored; an older save gets the default', () => {
    const { g } = newGame();
    g.appearance = { figure: 3, skin: 1, hair: 5, main: 4, trim: 9 };
    const d = parseSave(JSON.stringify(serialize(g)));
    const { g: h } = newGame();
    restore(h, d);
    expect(h.appearance).toEqual(g.appearance);
    delete d.appearance;
    restore(h, d);
    expect(h.appearance).toEqual(DEFAULT_APPEARANCE);
  });
});
