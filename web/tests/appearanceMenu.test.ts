// web/tests/appearanceMenu.test.ts
import { describe, expect, it } from 'vitest';
import { type Appearance, DEFAULT_APPEARANCE, FIGURES, LADY, offeredFigures, TRADE_FIGURE } from '../src/game/appearance.ts';
import {
  ABOVE,
  chooseAppearance,
  chooseLook,
  LARGE_AT,
  MENU_SIDES,
  MIRROR_SQUARE,
  VALUE_WIDTH,
  VALUES,
  COMPANION_FIGURE,
  TRADE_LABEL,
  turned,
  ultima5Mirror,
  WORLD_SQUARE,
} from '../src/game/appearanceMenu.ts';
import { readBritannia, tileAt } from '../src/data/maps.ts';
import { T } from '../src/game/tiles.ts';
import { SCENE_MAP, VIEW_SCENE } from '../src/game/intro.ts';
import { K, Pad } from '../src/game/io.ts';
import { newGame } from './helpers.ts';

/** A row's text without its arrows. */
const bare = (label = ''): string => label.replaceAll('\x1a', '').replaceAll('\x1b', '').trim();

describe('the Appearance screen', () => {
  const setup = () => {
    const { g, p } = newGame();
    Object.assign(g.options, { tileSet: 'standard', tiles: 'modern-pc', input: 'controller' });
    const tiles: [number, number, number][] = [];
    // The large figure beside the menu (the stage's), and where the Avatar was said to stand for the mirror.
    type Figure = { tile: number; x: number; y: number; size?: number } | null;
    const staged: (Figure | 'end')[] = [];
    const leaders: unknown[] = [];
    Object.assign(p.fx, {
      tilePx: (t: number, x: number, y: number) => tiles.push([t, x, y]),
      stage: (scene: { figure: Figure } | null) => staged.push(scene ? scene.figure : 'end'),
    });
    Object.assign(p.draw, { leader: (at: unknown) => leaders.push(at) });
    return { g, p, tiles, staged, leaders };
  };

  it('changes the row under the bar with left and right, and takes it with Done', async () => {
    const { g, p } = setup();
    // Figure right twice (Bard), down to Skin, left once, down six times to Done, A.
    p.keys.push(K.Right, K.Right, K.Down, K.Left, K.Down, K.Down, K.Down, K.Down, K.Down, K.Down, Pad.A);
    const a = await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    expect(a).toEqual({ ...DEFAULT_APPEARANCE, figure: 2, skin: DEFAULT_APPEARANCE.skin - 1 });
  });

  it('copies the large figure, grown as it is shown, and says so on the row until the next key', async () => {
    const { g, p } = setup();
    const copied: [number, number][] = [];
    const labels: string[] = [];
    Object.assign(p.fx, {
      copyFigure: async (tile: number, scale: number) => {
        copied.push([tile, scale]);
        return true;
      },
    });
    const waitKey = p.waitKey.bind(p);
    Object.assign(p, {
      waitKey: async () => {
        labels.push(bare(g.menuShown?.labels[6]));
        return waitKey();
      },
    });
    // Up twice from Figure (wrapping to Done, then Copy to clipboard), A, then Up and B.
    p.keys.push(K.Up, K.Up, Pad.A, K.Up, Pad.B);
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    expect(copied).toHaveLength(1);
    expect(copied[0][0]).toBeGreaterThanOrEqual(0x14c);
    expect(copied[0][0]).toBeLessThanOrEqual(0x14f);
    expect(copied[0][1]).toBe(3); // the large figure's 48 pixels to a tile's 16
    expect(labels).toEqual(['Copy to clipboard', 'Copy to clipboard', 'Copy to clipboard', 'Copied!', 'Copy to clipboard']);
  });

  it('holds the figure still on Copy to clipboard, left and right choosing the step to copy, and walks on after', async () => {
    const { g, p, staged } = setup();
    const copied: number[] = [];
    Object.assign(p.fx, {
      copyFigure: async (tile: number) => {
        copied.push(tile);
        return true;
      },
    });
    const shownNow = (): number => {
      const f = staged[staged.length - 1];
      return f && f !== 'end' ? f.tile : -1;
    };
    // Each wait for a key a while long (the screen's idle turned six times, a step every fourth - not a whole walk of
    // four steps, which would end where it began): whether the figure stepped through it, on the copy row and off it.
    let copyRow = '';
    const moved = { on: 0, off: 0 };
    const waitKey = p.waitKey.bind(p);
    Object.assign(p, {
      waitKey: async (idle: () => void | Promise<void>) => {
        const on = g.menuShown?.at === 6;
        if (on) copyRow = g.menuShown?.labels[6] ?? '';
        const was = shownNow();
        for (let i = 0; i < 6; i++) await idle();
        if (shownNow() !== was) moved[on ? 'on' : 'off']++;
        return waitKey();
      },
    });
    // Up twice to Copy to clipboard; Right, A; Left twice, A; down off the row, B.
    p.keys.push(K.Up, K.Up, K.Right, Pad.A, K.Left, K.Left, Pad.A, K.Down, Pad.B);
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    expect(copyRow.startsWith('\x1b') && copyRow.endsWith('\x1a')).toBe(true);
    expect(moved.on).toBe(0);
    expect(moved.off).toBeGreaterThan(0);
    // Each copy is the step shown: Right one on, then Left two back - two steps apart.
    expect(copied).toHaveLength(2);
    for (const t of copied) expect(t >= 0x14c && t <= 0x14f).toBe(true);
    expect(copied[1] - 0x14c).toBe((copied[0] - 0x14c + 2) & 3);
  });

  it('says it cannot copy where the platform has no clipboard for pictures', async () => {
    const { g, p } = setup();
    let shown = '';
    const waitKey = p.waitKey.bind(p);
    Object.assign(p, {
      waitKey: async () => {
        shown = bare(g.menuShown?.labels[6]);
        return waitKey();
      },
    });
    p.keys.push(K.Up, K.Up, Pad.A, Pad.B);
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    expect(shown).toBe('Cannot copy here');
  });

  it('gives nothing back on B', async () => {
    const { g, p } = setup();
    p.keys.push(K.Right, Pad.B);
    expect(await chooseAppearance(g, { ...DEFAULT_APPEARANCE })).toBeNull();
  });

  it('shows the Avatar below the mirror of the title’s bedroom, the mirror reflecting', async () => {
    const { g, p, tiles } = setup();
    p.keys.push(Pad.B);
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    const room = g.data.files.get('MISCMAPS.DAT').subarray(0x2c0);
    expect(room[MIRROR_SQUARE[0] + MIRROR_SQUARE[1] * 0x20]).toBe(0x9d);
    const at = (x: number, y: number): number[] => tiles.filter(([, px, py]) => px === 8 + x * 16 && py === 0x80 + y * 16).map(([t]) => t);
    expect(at(9, 1)).toContain(0x9e);
    expect(at(9, 2).some((t) => t >= 0x14c && t <= 0x14f)).toBe(true);
  });

  it('has the mirror give back the Avatar standing below it, as the party’s leader', async () => {
    const { g, p, leaders } = setup();
    p.keys.push(Pad.B);
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    expect(leaders).toContainEqual({ map: SCENE_MAP, x: MIRROR_SQUARE[0], y: MIRROR_SQUARE[1] + 1 });
    expect(leaders[leaders.length - 1]).toBeNull(); // and no one once it is left
  });

  it('shows the figure again, large and walking, beside the menu - clear of its box and the room - as it changes', async () => {
    const { g, p, staged } = setup();
    // Figure right (the mage), then wait a while on the menu, then B.
    p.keys.push(K.Right, Pad.B);
    const frames = new Set<number>();
    // Each wait for a key a while long: the screen's idle turns sixteen times first (a step every fourth).
    const waitKey = p.waitKey.bind(p);
    Object.assign(p, {
      waitKey: async (idle: () => void | Promise<void>) => {
        for (let i = 0; i < 16; i++) await idle();
        return waitKey();
      },
    });
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    expect(staged[staged.length - 1]).toBe('end'); // the stage put back as it was
    const figures = staged.filter((f): f is NonNullable<Exclude<typeof f, 'end'>> => !!f && f !== 'end');
    expect(figures.length).toBeGreaterThan(2);
    for (const f of figures) {
      expect(f.tile).toBeGreaterThanOrEqual(0x14c);
      expect(f.tile).toBeLessThanOrEqual(0x14f);
      frames.add(f.tile);
      expect([f.x, f.y]).toEqual([...LARGE_AT]);
      const size = f.size ?? 16;
      expect(size).toBeGreaterThanOrEqual(32); // large: twice a tile or more
      // Right of the menu's frame (text columns 8 to 30, rows 1 to 11), within the screen, above the room.
      expect(f.x).toBeGreaterThan(31 * 8 - 1);
      expect(f.x + size - 1).toBeLessThanOrEqual(319);
      expect(f.y).toBeGreaterThanOrEqual(8);
      expect(f.y + size - 1).toBeLessThan(VIEW_SCENE[1]);
    }
    expect(frames.size).toBeGreaterThan(1); // it walks
  });

  it('lays the world behind the menu, grown to the large figure, with the figure standing on grass', async () => {
    const { g, p } = setup();
    type Large = { tile: number; x: number; y: number; size: number; clip: number[]; place?: { x: number; y: number } | undefined };
    const large: Large[] = [];
    Object.assign(p.fx, {
      tileLarge: (tile: number, x: number, y: number, size: number, clip: number[], _ground?: number, place?: Large['place']) =>
        large.push({ tile, x, y, size, clip, place }),
    });
    p.keys.push(Pad.B);
    await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
    const brit = readBritannia(g.data.files, g.data.ovl);
    const [lx, ly] = LARGE_AT;
    const under = large.find((l) => l.x === lx && l.y === ly);
    expect(under?.place).toMatchObject({ x: WORLD_SQUARE[0], y: WORLD_SQUARE[1] });
    expect(tileAt(brit, ...WORLD_SQUARE)).toBe(T.Grass);
    for (const l of large) {
      expect(l.size).toBe(under?.size);
      expect(l.clip).toEqual(ABOVE);
      expect(l.tile).toBe(g.cycles.shown[tileAt(brit, l.place!.x, l.place!.y)]);
    }
    // Every EGA pixel above the room's frame is covered by a square, and the squares end there.
    const covers = (x: number, y: number) => large.some((l) => x >= l.x && x < l.x + l.size && y >= l.y && y < l.y + l.size);
    for (const [x, y] of [
      [0, 0],
      [319, 0],
      [0, ABOVE[3]],
      [319, ABOVE[3]],
      [lx, ly],
    ])
      expect(covers(x, y), `${x},${y}`).toBe(true);
    expect(Math.min(...large.map((l) => l.y))).toBeGreaterThan(-(under?.size ?? 0));
    expect(Math.max(...large.map((l) => l.y))).toBeLessThanOrEqual(ABOVE[3]);
  });

  it('draws a Lady Avatar as she is (a mage without the beard), and a Sir as he is', async () => {
    for (const [gender, lady] of [
      [LADY, true],
      [0x0b, false],
    ] as const) {
      const { g, p } = setup();
      g.s.members[0].gender = gender;
      const given: (boolean | undefined)[] = [];
      Object.assign(p.draw, { avatar: (_look: Appearance, l?: boolean) => given.push(l) });
      p.keys.push(K.Right, Pad.B); // the mage, then B
      await chooseAppearance(g, { ...DEFAULT_APPEARANCE });
      expect(given.length).toBeGreaterThan(1);
      expect(given.every((l) => l === lady)).toBe(true);
    }
  });

  it('draws the scene a game gives it, in its place: its world, its scene in the walk, its name and its address', async () => {
    const { g, p, tiles } = setup();
    const calls: string[] = [];
    const holes: unknown[] = [];
    const avatars: [Appearance, boolean | undefined][] = [];
    Object.assign(p.draw, {
      chromeHole: (r: unknown) => holes.push(r),
      avatar: (look: Appearance, lady?: boolean) => avatars.push([{ ...look }, lady]),
    });
    const scene = {
      rect: [8, 104, 311, 183] as const,
      world: () => calls.push('world'),
      scene: (step: number) => calls.push(`scene ${step}`),
      banner: (name: string) => calls.push(`banner ${name}`),
      lady: () => true,
    };
    // The figure turned once (the mage), then B.
    p.keys.push(K.Right, Pad.B);
    expect(await chooseLook(g, { ...DEFAULT_APPEARANCE }, scene)).toBeNull();
    expect(calls.filter((c) => c === 'world')).toHaveLength(1);
    expect(calls.indexOf('world')).toBeLessThan(calls.findIndex((c) => c.startsWith('scene')));
    expect(calls.filter((c) => c.startsWith('scene')).every((c) => /^scene [0-3]$/.test(c))).toBe(true);
    expect(calls.filter((c) => c.startsWith('banner'))).toEqual(['banner The Mirror']);
    expect(holes).toEqual([[8, 104, 311, 183], null]);
    expect(avatars.every(([, lady]) => lady === true)).toBe(true);
    expect(avatars.some(([look]) => look.figure === 1)).toBe(true);
    expect(avatars[avatars.length - 1][0]).toEqual(DEFAULT_APPEARANCE); // given up: drawn as it was
    expect(tiles).toEqual([]); // nothing of Ultima V's room
    // In play, no name in a border.
    calls.length = 0;
    g.inPlay = true;
    p.keys.push(Pad.B);
    await chooseLook(g, { ...DEFAULT_APPEARANCE }, scene);
    expect(calls.some((c) => c.startsWith('banner'))).toBe(false);
  });

  it('gives a scene that animates each pass of the wait for a key, with the step of the walk shown', async () => {
    const { g, p } = setup();
    const waits: number[] = [];
    const steps: number[] = [];
    const scene = {
      rect: [8, 104, 311, 183] as const,
      world: () => {},
      scene: (step: number) => steps.push(step),
      banner: () => {},
      lady: () => false,
      wait: (step: number) => waits.push(step),
    };
    const waitKey = p.waitKey.bind(p);
    Object.assign(p, {
      waitKey: async (idle: () => void | Promise<void>) => {
        for (let i = 0; i < 9; i++) await idle();
        return waitKey();
      },
    });
    p.keys.push(Pad.B);
    await chooseLook(g, { ...DEFAULT_APPEARANCE }, scene);
    // Every pass, not every fourth (the walk's): the step given the one the scene was last drawn in.
    expect(waits).toHaveLength(9);
    expect(waits[0]).toBe(steps[0]);
    expect(waits[8]).toBe(steps[steps.length - 1]);
    // Ultima V's own mirror has none: its wait is as it was.
    expect('wait' in ultima5Mirror(g)).toBe(false);
  });

  it('says where its box’s sides are, at the title and in play, for a game to draw beside it', async () => {
    for (const inPlay of [false, true]) {
      const { g, p } = setup();
      g.inPlay = inPlay;
      let frame: number[] = [];
      Object.assign(p.draw, { chrome: (_on: boolean, _row: number, only?: number[]) => only && (frame = [...only]) });
      Object.assign(p.draw, { chromeBox: (only: number[]) => (frame = [...only]) });
      p.keys.push(Pad.B);
      await chooseLook(g, { ...DEFAULT_APPEARANCE }, ultima5Mirror(g));
      expect([frame[0], frame[2]]).toEqual([...MENU_SIDES]);
    }
  });

  it('offers the figures the game has drawn, in the list’s order, and steps round them', () => {
    const figure = VALUES.find((r) => r.field === 'figure')!;
    const offered = offeredFigures();
    expect(figure.count).toBe(offered.length);
    expect(offered.map((k) => figure.name(k))).toEqual(['Paladin', 'Mage', 'Bard', 'Jester', 'Shepherd', 'Fighter']);
    expect(turned(figure, offered.at(-1)!, 1)).toBe(offered[0]);
    expect(turned(figure, offered[0], -1)).toBe(offered.at(-1));
    expect(turned(figure, 4, 1)).toBe(offered[5]); // the shepherd to the fighter, past those not drawn
  });

  it("offers a companion their trade's figure first, then the rest", () => {
    expect(COMPANION_FIGURE.name(TRADE_FIGURE)).toBe(TRADE_LABEL);
    expect(COMPANION_FIGURE.choices!()).toEqual([TRADE_FIGURE, ...offeredFigures()]);
    expect(turned(COMPANION_FIGURE, TRADE_FIGURE, -1)).toBe(offeredFigures().at(-1));
    expect(TRADE_LABEL.length).toBeLessThanOrEqual(VALUE_WIDTH - 2);
  });

  it("shows a companion the Figure row only where the game draws them by the one they choose, from their trade's", async () => {
    for (const figures of [false, true]) {
      const { g, p } = setup();
      const drawn: (number | undefined)[] = [];
      Object.assign(p.draw, { avatar: (_l: Appearance, _lady: boolean, base?: number) => drawn.push(base) });
      // Right on the first row, then up round to Done.
      p.keys.push(K.Right, K.Up, K.Enter);
      const start = { ...DEFAULT_APPEARANCE, figure: TRADE_FIGURE };
      const look = await chooseLook(g, start, ultima5Mirror(g), { name: 'Iolo', base: 0x144, lady: false, figures });
      expect(g.menuShown, `${figures}`).toBeNull();
      if (figures) {
        expect(look!.figure).toBe(0); // their trade's, then the fighter
        expect(drawn.slice(0, 2)).toEqual([0x144, 0x14c]);
      } else {
        expect(look!.figure).toBe(TRADE_FIGURE);
        expect(look!.skin).toBe(DEFAULT_APPEARANCE.skin + 1);
        expect(drawn[0]).toBe(0x144);
      }
    }
  });

  it('fits every value between its arrows with a space either side', () => {
    for (const row of [...VALUES, COMPANION_FIGURE])
      for (const v of row.choices?.() ?? Array.from({ length: row.count }, (_, k) => k))
        expect(row.name(v).length, `${row.label} ${row.name(v)}`).toBeLessThanOrEqual(VALUE_WIDTH - 2);
    for (const f of FIGURES) expect(f.name.length, f.name).toBeLessThanOrEqual(VALUE_WIDTH - 2);
  });
});
