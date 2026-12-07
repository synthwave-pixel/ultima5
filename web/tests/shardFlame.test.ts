import { describe, expect, it } from 'vitest';
import { freeActor, setActor } from '../src/game/actors.ts';
import { useShard } from '../src/game/magic.ts';
import { newGame } from './helpers.ts';

/**
 * A shard held up at its flame (magic.ts useShard). 1988 said "...and cast it into the Flame of Truth!" there whether
 * or not its Shadowlord stood before it, and only then did nothing - the shard kept, though the player read that it
 * was gone. The port says so only when the Shadowlord is there to be undone; before he comes, that the Flame will not
 * take it, and that the shard is still the party's.
 */
describe('a shard at its flame', () => {
  /** The party at the Flame of Truth, holding the Shard of Falsehood. */
  const atFlame = (): ReturnType<typeof newGame> => {
    const game = newGame();
    const { g } = game;
    const s = g.s;
    s.mapId = g.data.bytes(0x488a, 3)[0];
    s.level = g.data.bytes(0x488e, 3)[0];
    s.x = g.data.bytes(0x4882, 3)[0];
    s.y = g.data.bytes(0x4886, 3)[0];
    s.shards[0] = 0xff;
    g.soundOff = true;
    return game;
  };

  it('says before its Shadowlord comes that the Flame will not take it, and keeps it', async () => {
    const { g, p } = atFlame();
    const from = p.log.length;
    await useShard(g, 0);
    const said = p.log.slice(from);
    expect(said).toMatch(/Shard\s*of\s+Falsehood/);
    expect(said).not.toMatch(/cast it into/);
    expect(said).toMatch(/will not take it/);
    expect(said).toMatch(/still thine/);
    expect(g.s.shards[0]).toBe(0xff);
  });

  it('says nothing new away from its flame: no effect, as 1988 says', async () => {
    const { g, p } = atFlame();
    g.s.x ^= 1;
    const from = p.log.length;
    await useShard(g, 0);
    const said = p.log.slice(from);
    expect(said).toMatch(/No effect/);
    expect(said).not.toMatch(/will not take it/);
    expect(g.s.shards[0]).toBe(0xff);
  });

  it('casts it in as 1988 does once its Shadowlord stands before the flame', async () => {
    const { g, p } = atFlame();
    const s = g.s;
    s.d58cb = 0;
    // Called forth as Yell calls him (cmds.ts yellInTown): an actor before the flame, a townsman of the place for him.
    const slot = freeActor(g, true);
    setActor(g, slot, 0xfc, 0xfc, s.x, s.y - 1, s.level, 0);
    const npc = s.npcTypes.lastIndexOf(0);
    Object.assign(s.npcs[npc], { f0: 1, actor: slot, x: s.x, y: s.y - 1, z: s.level });
    s.npcTypes[npc] = 0xfc;
    const from = p.log.length;
    await useShard(g, 0);
    const said = p.log.slice(from);
    expect(said).toMatch(/cast it into the Flame of\s+Truth!/);
    expect(said).not.toMatch(/will not take it/);
    expect(said).toMatch(/is\s+wrought/);
    expect(s.shards[0]).toBe(0);
  });
});
