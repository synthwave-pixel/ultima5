import { afterEach, describe, expect, it, vi } from 'vitest';
import { Framebuffer, type TileArt } from '../src/ui/framebuffer';

/**
 * A letter drawn on the colour page by writing its pixels, not by a call to fill or copy for each of them (the
 * owner's, 2026-12-03): the Standard look's letter is 32 by 32 colour pixels, and a typed array's fill() for a run of
 * one pixel costs some tens of times what writing the pixel does - a thousand of them a letter, a panel's worth of
 * letters a step, held the walk's glide still on a slow machine. What it draws is held by letterPixels.test.ts.
 */

const fonts = [{ rows: new Uint8Array(128 * 8).fill(0xa5) }, { rows: new Uint8Array(128 * 8).fill(0x5a) }];

/** A tile art of its own lettering, `side` by `side`, every other pixel ink. */
function lettered(side: number, extra: Partial<TileArt> = {}): TileArt {
  const ink = Uint8Array.from({ length: side * side }, (_, i) => i & 1);
  return { draw: () => {}, block: () => {}, glyph: () => ink, ...extra };
}

/** The colour-page fills and copies (typed-array calls on a Uint32Array) that drawing a letter takes. */
function callsFor(draw: (fb: Framebuffer) => void, setup: (fb: Framebuffer) => void = () => {}): number {
  const fb = new Framebuffer(new Uint8Array(512 * 128), fonts);
  setup(fb);
  let n = 0;
  type Call = (this: unknown, ...a: unknown[]) => unknown;
  const proto = Object.getPrototypeOf(Uint32Array.prototype) as { fill: Call; set: Call };
  for (const name of ['fill', 'set'] as const) {
    const was = proto[name];
    vi.spyOn(proto, name).mockImplementation(function (this: unknown, ...a: unknown[]) {
      if (this instanceof Uint32Array) n++;
      return was.apply(this, a);
    });
  }
  draw(fb);
  vi.restoreAllMocks();
  return n;
}

afterEach(() => vi.restoreAllMocks());

describe('a letter drawn on the colour page', () => {
  it('in the Classic look, written pixel by pixel: no fill for each of its 64 EGA pixels', () => {
    expect(callsFor((fb) => fb.glyph(0, 0x41, 3, 3, 15, 1))).toBe(0);
  });

  it("in a tile art's own lettering at the colour page's grain (the Standard look's): no fill for each pixel", () => {
    expect(
      callsFor(
        (fb) => fb.glyph(0, 0x41, 3, 3, 15, 1),
        (fb) => (fb.art = lettered(32)),
      ),
    ).toBe(0);
  });

  it('at twice the grain, too', () => {
    expect(
      callsFor(
        (fb) => fb.glyph(0, 0x41, 3, 3, 15, 1),
        (fb) => (fb.art = lettered(16)),
      ),
    ).toBe(0);
  });

  it('a rune part read into its English: no fill for each pixel', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const english = lettered(32).glyph!(0)!;
    const runes = lettered(32, { fineRunes: true, reading: () => english });
    const n = callsFor(
      (fb) => {
        now = 2000;
        fb.stepRunes(now);
      },
      (fb) => {
        fb.art = runes;
        fb.glyph(1, 0x41, 3, 3, 15, 1);
      },
    );
    expect(n).toBe(0);
  });

  it('a pixel plotted: no fill for each row of its block', () => {
    expect(callsFor((fb) => fb.plot(10, 10, 4))).toBe(0);
  });
});
