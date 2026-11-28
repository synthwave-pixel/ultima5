import { describe, expect, it } from 'vitest';
import { drawVitals } from '../src/game/frame.ts';
import { journeyOnward } from '../src/game/run.ts';
import { newGame } from './helpers.ts';

/**
 * The regalia worn, on the band under the party (#78): tuono21 put on the Black Badge in Blackthorn's palace and saw
 * nothing say so - the party box's top border names it, but that border's title gives way to every list's. The band
 * names it where no lasting spell does, as 1988's one slot showed the spell's letter or else the regalia.
 */
describe('the band under the party', () => {
  const band = (regalia: number, icon = 0): string => {
    const { g, p } = newGame();
    journeyOnward(g);
    g.options.tileSet = 'standard';
    g.regalia = regalia;
    g.s.icon = icon;
    drawVitals(g);
    return p.rows[8].join('').slice(24, 40);
  };

  it('names the regalia worn', () => {
    expect(band(0x1d)).toContain('Black Badge');
    expect(band(0x1c)).toContain('Crown');
    expect(band(0x0e)).toContain('Amulet');
    expect(band(0).trim()).not.toMatch(/[A-Za-z]/);
  });

  it('names a lasting spell over them, while it lasts', () => {
    expect(band(0x1d, 0x51)).toContain('Quickness');
  });
});
