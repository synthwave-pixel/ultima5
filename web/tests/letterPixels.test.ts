import { afterEach, describe, expect, it, vi } from 'vitest';
import { GLYPH_SIZE } from '../src/data/font';
import { Framebuffer, HI, HI_WIDTH, type TileArt } from '../src/ui/framebuffer';

/**
 * Every way a letter reaches the screen, drawn pixel for pixel as it was before its drawing was made faster (the
 * owner's, 2026-12-03): each scenario's pages - the game's EGA pages, the colour pages, the light they give, the letters
 * kept over the cells - hashed, and the hashes held in this file's snapshot. A change that draws one pixel otherwise
 * changes a hash. Draw letters differently on purpose and the snapshot is to be written again (vitest -u), with care.
 */

/** A seeded random source (mulberry32): the same letters, colours and cells on every run. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a over a typed array's bytes. */
function hash(a: ArrayBufferView): string {
  const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let h = 0x811c9dc5;
  for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

type Inside = {
  pages: Uint8Array[];
  hi: Uint32Array[];
  shine: ({ lit: Uint8Array; colour: Uint32Array } | undefined)[];
  letters: Map<number, unknown>[];
};

/** Everything a scenario drew, hashed. */
function drawn(fb: Framebuffer): Record<string, string> {
  const i = fb as unknown as Inside;
  const out: Record<string, string> = {};
  for (let p = 0; p < 3; p++) {
    out[`ega${p}`] = hash(i.pages[p]);
    out[`colour${p}`] = hash(i.hi[p]);
    const s = i.shine[p];
    if (s) out[`shine${p}`] = hash(s.lit) + hash(s.colour);
    if (i.letters[p].size) out[`letters${p}`] = hash(new TextEncoder().encode(JSON.stringify([...i.letters[p]])));
  }
  return out;
}

/** Two fonts of random rows (the game's IBM.CH and RUNES.CH stand-ins), and tiles of random pixels. */
function made(seed: number): Framebuffer {
  const rnd = seeded(seed);
  const rows = (): Uint8Array => Uint8Array.from({ length: 128 * 8 }, () => Math.floor(rnd() * 256));
  const tiles = Uint8Array.from({ length: 512 * 128 }, () => Math.floor(rnd() * 256));
  return new Framebuffer(tiles, [{ rows: rows() }, { rows: rows() }]);
}

/** A glyph `side` by `side` of random ink, one for each code, the same each run. */
function shapes(side: number, seed: number): (code: number) => Uint8Array {
  const rnd = seeded(seed);
  const all = Array.from({ length: 128 }, () => Uint8Array.from({ length: side * side }, () => (rnd() < 0.4 ? 1 : 0)));
  return (code) => all[code & 0x7f];
}

/** A tile drawn on the colour page as no two pixels alike: a sign's wall, so that a letter cut into it shows its every pixel. */
function wall(page: Uint32Array, tile: number, x: number, y: number): void {
  for (let r = 0; r < 16 * HI; r++)
    for (let c = 0; c < 16 * HI; c++)
      page[(y + r) * HI_WIDTH + x + c] = (0xff000000 | (Math.imul(tile + 1, 0x9e3779b1) + r * 0x10305 + c * 0x701)) >>> 0;
}

/** A tile art of its own lettering, `side` by `side` (32 the Standard look's grain: a colour pixel each). */
function lettered(side: number, extra: Partial<TileArt> = {}): TileArt {
  const glyph = shapes(side, side);
  return { draw: wall, block: () => {}, glyph: (code) => (code >= 0x20 && code <= 0x7a ? glyph(code) : null), ...extra };
}

/** Every code of both fonts, laid over the screen's cells, in random colours - some of them the port's extra ones. */
function everyCode(fb: Framebuffer, seed: number, fonts = [0, 1]): void {
  const rnd = seeded(seed);
  let cell = 0;
  for (const font of fonts)
    for (let code = 0; code < 256; code++) {
      const column = cell % 41; // the 41st runs off the screen's right
      const row = Math.floor(cell / 41) % 26; // the 26th off its foot
      cell++;
      const colour = (): number => (rnd() < 0.1 ? 16 + Math.floor(rnd() * 64) : Math.floor(rnd() * 16));
      fb.glyph(font, code, column, row, colour(), colour(), rnd() < 0.3);
    }
}

afterEach(() => vi.restoreAllMocks());

describe('letters drawn pixel for pixel as before', () => {
  it('the Classic look: the game font alone', () => {
    const fb = made(1);
    everyCode(fb, 11);
    expect(drawn(fb)).toMatchSnapshot();
  });

  for (const side of [8, 16, 32])
    it(`a tile art's own lettering, ${side} by ${side}`, () => {
      const fb = made(2);
      fb.art = lettered(side);
      everyCode(fb, 12);
      expect(drawn(fb)).toMatchSnapshot();
    });

  it("the game's symbols drawn finely (fineSymbol), and DOS's letters", () => {
    const fb = made(3);
    fb.art = lettered(32, { fineSymbol: (code) => code < 0x20 || code > 0x7a });
    everyCode(fb, 13, [0]);
    fb.dosLetters = true;
    fb.page = 1;
    everyCode(fb, 14, [0]);
    expect(drawn(fb)).toMatchSnapshot();
  });

  it("letters set in a face (letterOf): the colour page keeps only the cell's ground", () => {
    const fb = made(4);
    fb.art = lettered(32);
    fb.letterOf = (font, code) => (font === 0 && code >= 0x41 && code <= 0x5a ? { face: 'mono', text: String.fromCharCode(code) } : null);
    everyCode(fb, 15);
    expect(drawn(fb)).toMatchSnapshot();
  });

  it('runes read into their English, at every step of the dissolve', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const fb = made(5);
    const english = shapes(32, 99);
    fb.art = lettered(32, { fineRunes: true, reading: (code) => (code >= 0x41 && code <= 0x5f ? english(code) : null) });
    for (let code = 0x41; code <= 0x5f; code++) fb.glyph(1, code, (code - 0x41) % 40, 2 + Math.floor((code - 0x41) / 40), 15, 1);
    const steps: Record<string, string>[] = [];
    for (const t of [0, 200, 600, 900, 1200, 1600, 2400, 5000]) {
      now = 1000 + t;
      fb.stepRunes(now);
      steps.push(drawn(fb));
    }
    fb.glyph(1, 0x45, 5, 6, 14, 0); // one more, read at once
    fb.finishRunes();
    steps.push(drawn(fb));
    expect(steps).toMatchSnapshot();
  });

  for (const [name, style] of [
    ['carved', {}],
    ['painted', { signStyle: { ink: 0xc08040 } }],
    ['cut in colour', { signInk: 0x40a0ff, carve: 'paint' }],
  ] as const)
    it(`a sign on the wall, ${name}, as it is read and as it is drawn read`, () => {
      let now = 5000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      const fb = made(6);
      const english = shapes(32, 77);
      fb.art = lettered(32, { fineRunes: true, reading: (code) => (code >= 0x41 && code <= 0x5f ? english(code) : null) });
      Object.assign(fb, style);
      // A wall behind it: tiles, then the sign's runes over them.
      for (let y = 0; y < 200; y += 16) for (let x = 0; x < 320; x += 16) fb.tile((x + y) & 0xff, x, y);
      fb.readSign('north');
      for (let code = 0x41; code <= 0x5f; code++) fb.glyph(1, code, 4 + ((code - 0x41) % 30), 10 + Math.floor((code - 0x41) / 30), 15, 1);
      const steps = [drawn(fb)];
      for (const t of [300, 900, 1800, 4000]) {
        now = 5000 + t;
        fb.stepRunes(now);
        steps.push(drawn(fb));
      }
      // Drawn again later (the dungeon's view, frame by frame): shown as far read as it now is.
      fb.readSign('north');
      for (let code = 0x41; code <= 0x5f; code++)
        fb.glyph(1, code, 4 + ((code - 0x41) % 30), 14 + Math.floor((code - 0x41) / 30), 14, 0, true);
      fb.readSign('east', false); // not yet read: its runes alone
      fb.glyph(1, 0x50, 2, 20, 15, 1);
      fb.readSign(null);
      steps.push(drawn(fb));
      expect(steps).toMatchSnapshot();
    });

  it('a sign carved from a face of its own (letterMask), at its grain and at half of it', () => {
    vi.spyOn(performance, 'now').mockImplementation(() => 0);
    const fb = made(7);
    const fine = shapes(32, 31);
    const coarse = shapes(16, 32);
    fb.art = lettered(32, { fineRunes: true, reading: (code) => (code >= 0x41 && code <= 0x5f ? fine(code) : null) });
    for (let y = 0; y < 200; y += 16) for (let x = 0; x < 320; x += 16) fb.tile((x * 3 + y) & 0xff, x, y);
    for (const [row, side] of [
      [4, 32],
      [12, 16],
    ] as const) {
      fb.letterMask = (_face, text) => (side === 32 ? fine : coarse)(text.charCodeAt(0));
      fb.readSign(`sign${row}`);
      for (let code = 0x41; code <= 0x5f; code++) fb.glyph(1, code, 3 + ((code - 0x41) % 30), row + Math.floor((code - 0x41) / 30), 15, 1);
      fb.stepRunes(1500);
      fb.readSign(null);
    }
    expect(drawn(fb)).toMatchSnapshot();
  });

  it('pixels, lines and tiles drawn as EGA pixels: in a line ink, giving light, kept out of a mask, part off the screen', () => {
    const fb = made(8);
    const rnd = seeded(18);
    for (let n = 0; n < 400; n++) fb.plot(Math.floor(rnd() * 340) - 10, Math.floor(rnd() * 220) - 10, Math.floor(rnd() * 16));
    fb.lineInk = Uint32Array.from({ length: 16 }, (_, i) => (0xff000000 | (i * 0x0f0f0f)) >>> 0);
    for (let n = 0; n < 40; n++)
      fb.line(Math.floor(rnd() * 320), Math.floor(rnd() * 200), Math.floor(rnd() * 320), Math.floor(rnd() * 200), n);
    fb.lineInk = null;
    fb.emit(true);
    for (let n = 0; n < 20; n++)
      fb.line(Math.floor(rnd() * 320), Math.floor(rnd() * 200), Math.floor(rnd() * 320), Math.floor(rnd() * 200), 14);
    fb.emit(false);
    fb.mask([[100, 50, 180, 120]]);
    for (let n = 0; n < 40; n++) fb.line(0, n * 5, 319, 199 - n * 5, 9);
    fb.mask(null);
    const other = Uint8Array.from({ length: 512 * 128 }, () => Math.floor(rnd() * 256));
    for (const [x, y] of [
      [-8, -8],
      [312, 100],
      [100, 192],
      [40, 40],
    ])
      fb.tile(7, x, y, other);
    expect(drawn(fb)).toMatchSnapshot();
  });

  it('three thousand letters of every kind, one over another, on all three pages', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const fb = made(9);
    const rnd = seeded(19);
    const english = shapes(32, 5);
    const arts = [
      null,
      lettered(32),
      lettered(16),
      lettered(32, { fineSymbol: () => true }),
      lettered(32, { fineRunes: true, reading: (code) => (code >= 0x41 && code <= 0x5f ? english(code) : null) }),
    ];
    const plain = fb.art;
    for (let n = 0; n < 3000; n++) {
      now += 7;
      fb.page = Math.floor(rnd() * 3);
      fb.art = arts[Math.floor(rnd() * arts.length)] ?? plain;
      if (rnd() < 0.02) fb.readSign(rnd() < 0.5 ? `s${Math.floor(rnd() * 3)}` : null, rnd() < 0.8);
      const colour = (): number => (rnd() < 0.1 ? 16 + Math.floor(rnd() * 64) : Math.floor(rnd() * 16));
      fb.glyph(
        rnd() < 0.5 ? 0 : 1,
        Math.floor(rnd() * 256),
        Math.floor(rnd() * 41),
        Math.floor(rnd() * 26),
        colour(),
        colour(),
        rnd() < 0.3,
      );
      if (n % 50 === 0) fb.stepRunes(now);
    }
    fb.readSign(null);
    expect(drawn(fb)).toMatchSnapshot();
  });

  it('a cell is GLYPH_SIZE EGA pixels square (the rest of this file depends on it)', () => {
    expect(GLYPH_SIZE).toBe(8);
  });
});
