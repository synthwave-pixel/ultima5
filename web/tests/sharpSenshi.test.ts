import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng } from '../tools/png.ts';
import { ALL_TILES, TILES_NAMES } from '../src/game/settings.ts';
import { cellOf, rgba, sheetArt, X68K_ORIGINAL_SHEET, X68K_SHEET } from '../src/ui/sheetArt.ts';
import { nativeSize, ownPiece, PIECES, skinFromSheet, SKIN_SPECS, X68K_PALETTE } from '../src/ui/skins.ts';

const graphic = (name: string) => decodePng(readFileSync(new URL(`../public/graphics/${name}`, import.meta.url)));
const words = (png: ReturnType<typeof decodePng>): Uint32Array =>
  new Uint32Array(png.data.buffer.slice(png.data.byteOffset, png.data.byteOffset + png.data.byteLength));

/**
 * Sharp Senshi ('x68k-original'): the Sharp X68000 release's tiles and dungeon in the machine's own eight colours, as
 * its disks have them - beside Sharp Shukumei ('x68k'), the same in gentler ones (#33). The two halves of the
 * Japanese title, Ultima V: Shukumei no Senshi (Pony Canyon, 1990).
 */
describe('Sharp Senshi, the X68000 in its own colours', () => {
  it('is named beside Sharp Shukumei, the toned-down look', () => {
    expect(TILES_NAMES.x68k).toBe('Sharp Shukumei');
    expect(TILES_NAMES['x68k-original']).toBe('Sharp Senshi');
  });

  it("draws the set's squares in its own eight colours, each pixel as the sheet has it", () => {
    const png = graphic('x68k-u5-tiles.png');
    const art = sheetArt(X68K_ORIGINAL_SHEET, new Uint8Array(512 * 128), words(png), png.width, null);
    const own = new Set([...X68K_PALETTE.map(rgba)]);
    for (const tile of [5, 6, 8, 48, 0x100, 0x101]) {
      const sq = art.square(tile)!;
      expect(
        sq.every((v) => v >>> 24 === 0 || own.has(v)),
        `tile ${tile}`,
      ).toBe(true);
    }
    expect(Array.from(art.square(5)!)).toEqual(Array.from(cellOf(X68K_SHEET, words(png), png.width, 5)));
  });

  it('draws its dungeon, its lines and its sign in the eight, its frame as Shukumei’s', () => {
    const png = graphic('x68k-u5-dungeon.png');
    const spec = SKIN_SPECS['x68k-original']!;
    expect(spec.sheet).toBe(SKIN_SPECS.x68k!.sheet);
    const skin = skinFromSheet('x68k-original', words(png), png.width, spec.colours, spec.tone);
    const own = new Set(X68K_PALETTE.map(rgba));
    const wall = skin.piece('DNG1', 0)!;
    expect(wall.px.every((v) => v >>> 24 === 0 || own.has(v))).toBe(true);
    for (const v of spec.colours.ink) expect(own.has(v)).toBe(true);
    expect(spec.colours.sign).toEqual({ plate: 0x000000, edge: 0x0000ff, ink: 0xffffff });
    expect(spec.colours.frame).toEqual(SKIN_SPECS.x68k!.colours.frame);
  });

  it('cuts every piece as Shukumei does, the same pieces its own', () => {
    for (const p of PIECES) {
      expect(nativeSize('x68k-original', p.file, p.i), `${p.file} ${p.i}`).toEqual(nativeSize('x68k', p.file, p.i));
      expect(ownPiece('x68k-original', p.file, p.i), `${p.file} ${p.i}`).toBe(ownPiece('x68k', p.file, p.i));
    }
  });
});

describe("every look's name", () => {
  it('fits the Look line: 21 columns, "Look: " and 15 for the name', () => {
    for (const t of ALL_TILES) expect(`Look: ${TILES_NAMES[t]}`.length, t).toBeLessThanOrEqual(21);
  });
});
