import { describe, expect, it } from 'vitest';
import { openFigure } from '../src/ui/screen.ts';

/** RGBA in memory order (0xAABBGGRR), opaque. */
const rgba = (rgb: number): number => (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;

describe('a dungeon map tile drawn open (openFigure)', () => {
  it('lets its near-black through, the floor beneath showing, and keeps the rest', () => {
    // A ladder's shaft (Remastered's 0x1a1416), its rails (0x1e3c5e, 0x3a6c9c), pure black, and a clear pixel.
    const px = new Uint32Array([rgba(0x1a1416), rgba(0x1e3c5e), rgba(0x3a6c9c), rgba(0x000000), 0]);
    const out = openFigure(px);
    expect([...out].map((v) => v >>> 24)).toEqual([0, 0xff, 0xff, 0, 0]);
    expect(out[1]).toBe(px[1]);
    // Made once for each figure.
    expect(openFigure(px)).toBe(out);
  });
});
