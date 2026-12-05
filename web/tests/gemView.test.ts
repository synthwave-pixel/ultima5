import { describe, expect, it } from 'vitest';
import { actor } from '../src/game/actors.ts';
import { viewGem } from '../src/game/look.ts';
import { leaveVehicle } from '../src/game/objectStores.ts';
import { enterWorld } from '../src/game/outdoors.ts';
import { Colour } from '../src/ui/colours.ts';
import { isGround, tileAt } from '../src/game/world.ts';
import { Pad } from '../src/game/io.ts';
import { newGame } from './helpers.ts';

type Made = ReturnType<typeof newGame>;
type Icon = { tile: number; x: number; y: number; size: number };

/** The party out in Britannia at (x, y) under `rules`, nobody about, the view closed at once. */
const outside = (rules: 'modern' | 'story' | 'classic', x = 0x56, y = 0x6a): Made => {
  const made = newGame();
  const { g, p } = made;
  g.options.rules = rules;
  Object.assign(g.s, { mapId: 0, level: 0, x, y, hour: 12, minute: 0 });
  enterWorld(g);
  for (let i = 1; i < 0x20; i++) actor(g, i).tile = 0;
  p.waitKey = async () => Pad.A;
  return made;
};

/** Every icon the view draws, where the look draws them (the Standard look's real tiles). */
const recordIcons = ({ g }: Made): Icon[] => {
  const icons: Icon[] = [];
  g.draw.icon = (tile, x, y, size) => (icons.push({ tile, x, y, size }), true);
  return icons;
};

/** The picture's pixel for the window's square (c, r). */
const pixel = (c: number, r: number): [number, number] => [0x20 + c * 4, 0x20 + r * 4];

/** Someone at (x, y) of the party's level: `anim` the figure they show. */
const put = ({ g }: Made, slot: number, x: number, y: number, anim: number): void => {
  const a = actor(g, slot);
  Object.assign(a, { tile: anim, anim, x, y, z: g.s.level });
};

const look = (made: Made, vision?: Parameters<typeof viewGem>[3]): Promise<void> => viewGem(made.g, made.g.s.x, made.g.s.y, vision);

describe("the gem's view in the look's own tiles", () => {
  it('draws each of the 32 by 32 squares as its real tile, four pixels a side, where the look has the art', async () => {
    const made = outside('classic');
    const { g } = made;
    const icons = recordIcons(made);
    await look(made);
    for (let r = 0; r < 32; r++)
      for (let c = 0; c < 32; c++) {
        const [x, y] = pixel(c, r);
        const tile = tileAt(g, g.s.chunkX + c, g.s.chunkY + r);
        expect(icons).toContainEqual({ tile, x, y, size: 4 });
      }
  });

  it('lays the ground under what stands on it (a towne, a sign), as the view does, rather than black', async () => {
    const made = outside('classic');
    const { g } = made;
    const icons = recordIcons(made);
    await look(made);
    let standing = 0;
    for (let r = 0; r < 32; r++)
      for (let c = 0; c < 32; c++) {
        const tile = tileAt(g, g.s.chunkX + c, g.s.chunkY + r);
        if (isGround(tile)) continue;
        standing++;
        const [x, y] = pixel(c, r);
        const here = icons.filter((i) => i.x === x && i.y === y).map((i) => i.tile);
        expect(here.indexOf(tile)).toBeGreaterThan(0);
        expect(isGround(here[0])).toBe(true);
      }
    expect(standing).toBeGreaterThan(0);
  });

  it("keeps 1988's symbols where the look has no such art", async () => {
    const made = outside('modern');
    const { g } = made;
    let plotted = 0;
    g.draw.plot = () => void plotted++;
    g.draw.line = () => void plotted++;
    g.draw.icon = () => false;
    await look(made);
    expect(plotted).toBeGreaterThan(100);
  });

  it('shows the party in its square, blinking, in the real tiles', async () => {
    const made = outside('classic');
    const { g, p } = made;
    const icons = recordIcons(made);
    const ticks: number[] = [];
    (p as { waitKey: (idle: () => void | Promise<void>) => Promise<number> }).waitKey = async (tick) => {
      for (let i = 0; i < 8; i++) {
        const before = icons.length;
        void tick();
        ticks.push(icons.length - before);
      }
      return Pad.A;
    };
    let inverted = 0;
    g.draw.invert = () => void inverted++;
    await look(made);
    const [x, y] = pixel((g.s.x - g.s.chunkX) & 0xff, (g.s.y - g.s.chunkY) & 0xff);
    const party = 0x100 + (g.s.partyTile & 0xff);
    expect(icons.filter((i) => i.tile === party && i.x === x && i.y === y).length).toBeGreaterThanOrEqual(2);
    expect(ticks.filter((n) => n > 0).length).toBe(2); // redrawn every fourth tick: off, then on
    expect(inverted).toBe(0);
  });
});

describe("who stands in the gem's view (Modern and Story)", () => {
  it('draws the creatures and townsfolk in its window over their squares, and nobody beyond it or on another level', async () => {
    const made = outside('modern');
    const { g } = made;
    const [cx, cy] = [g.s.chunkX, g.s.chunkY];
    put(made, 1, cx + 3, cy + 4, 0x70); // in the window
    put(made, 2, cx + 40, cy + 4, 0x74); // beyond it
    put(made, 3, cx + 6, cy + 6, 0x78);
    actor(g, 3).z = 1; // another level
    const icons = recordIcons(made);
    await look(made);
    const [x, y] = pixel(3, 4);
    expect(icons).toContainEqual({ tile: 0x170, x, y, size: 4 });
    expect(icons.some((i) => i.tile === 0x174)).toBe(false);
    expect(icons.some((i) => i.tile === 0x178)).toBe(false);
  });

  it('draws a ship left at anchor in the window', async () => {
    const made = outside('story');
    const { g } = made;
    const [x0, y0] = [(g.s.chunkX + 10) & 0xff, (g.s.chunkY + 12) & 0xff];
    leaveVehicle(g, { kind: 'frigate', tile: 0x20, x: x0, y: y0, z: 0, hull: 50, skiffs: 0 });
    const icons = recordIcons(made);
    await look(made);
    const [x, y] = pixel(10, 12);
    expect(icons).toContainEqual({ tile: 0x120, x, y, size: 4 });
  });

  it('shows nobody under Classic, as 1988 did', async () => {
    const made = outside('classic');
    const { g } = made;
    put(made, 1, g.s.chunkX + 3, g.s.chunkY + 4, 0x70);
    const icons = recordIcons(made);
    await look(made);
    expect(icons.some((i) => i.tile >= 0x100 && i.tile !== 0x100 + (g.s.partyTile & 0xff))).toBe(false);
  });

  it("marks them with a yellow dot where the look draws 1988's symbols", async () => {
    const made = outside('modern');
    const { g } = made;
    put(made, 1, g.s.chunkX + 3, g.s.chunkY + 4, 0x70);
    g.draw.icon = () => false;
    const fills: { pen: number; at: number[] }[] = [];
    g.draw.fill = (...at: number[]) => void fills.push({ pen: g.draw.pen, at });
    await look(made);
    const [x, y] = pixel(3, 4);
    expect(fills).toContainEqual({ pen: Colour.brightYellow, at: [x + 1, y + 1, x + 2, y + 2] });
  });
});

describe("the gem's view framed and named (Modern and Story)", () => {
  const caption = (made: Made): string => made.p.rows[21].join('').trim();

  it.each([
    ['gem', 'View gem'],
    ['spell', 'In Quas Wis'],
    ['scroll', 'View scroll'],
    ['ball', 'Crystal ball'],
  ] as const)('frames the picture and names a %s under it', async (vision, name) => {
    const made = outside('modern');
    const { g } = made;
    const boxes: (number[] | null)[] = [];
    g.draw.chromeBox = (rect) => void boxes.push(rect);
    let said = '';
    made.p.waitKey = async () => ((said = caption(made)), Pad.A);
    await look(made, vision);
    expect(boxes[0]).toEqual([0x1c, 0x1c, 0xa3, 0xa3]);
    expect(boxes.at(-1)).toBeNull(); // let go when the view is put back
    expect(said).toBe(name);
  });

  it('has neither under Classic', async () => {
    const made = outside('classic');
    const { g } = made;
    const boxes: (number[] | null)[] = [];
    g.draw.chromeBox = (rect) => void boxes.push(rect);
    let said = '';
    made.p.waitKey = async () => ((said = caption(made)), Pad.A);
    await look(made, 'gem');
    expect(boxes.filter((b) => b !== null)).toEqual([]);
    expect(said).toBe('');
  });
});
