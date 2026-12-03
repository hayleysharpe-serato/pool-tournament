import { describe, expect, it } from 'vitest';
import { drawPools, drawTournament, poolSchedule, POOL_IDS } from './index';
import { ids, seededRng } from './test-helpers';

const pairKey = (a: string, b: string) => [a, b].sort().join('|');

describe('drawPools', () => {
  const expected: Record<number, number[]> = {
    12: [3, 3, 3, 3],
    13: [4, 3, 3, 3],
    14: [4, 4, 3, 3],
    15: [4, 4, 4, 3],
    16: [4, 4, 4, 4],
  };

  for (const [n, sizes] of Object.entries(expected)) {
    it(`draws ${n} players into pools of ${sizes.join(', ')}`, () => {
      const players = ids(Number(n));
      const pools = drawPools(players, seededRng(42));
      expect(POOL_IDS.map((p) => pools[p].length)).toEqual(sizes);
      const all = POOL_IDS.flatMap((p) => pools[p]);
      expect(all.slice().sort()).toEqual(players.slice().sort());
    });
  }

  it.each([0, 11, 17, 20])('refuses %i players', (n) => {
    expect(() => drawPools(ids(n), seededRng(1))).toThrow(/12–16/);
  });

  it('refuses duplicate player ids', () => {
    expect(() => drawPools([...ids(12), 'p1'], seededRng(1))).toThrow(/duplicate/);
  });

  it('gives the same draw for the same seed and a different draw for another seed', () => {
    const players = ids(13);
    expect(drawPools(players, seededRng(7))).toEqual(drawPools(players, seededRng(7)));
    expect(drawPools(players, seededRng(7))).not.toEqual(drawPools(players, seededRng(8)));
  });

  it('works without an rng', () => {
    const pools = drawPools(ids(13));
    expect(POOL_IDS.flatMap((p) => pools[p])).toHaveLength(13);
  });
});

describe('poolSchedule', () => {
  it('pool of 4: every pair meets exactly once across 3 rounds, 2 games per round', () => {
    const players = ids(4);
    const fixtures = poolSchedule('B', players);
    expect(fixtures).toHaveLength(6);
    const keys = fixtures.map((f) => pairKey(f.playerAId, f.playerBId));
    expect(new Set(keys).size).toBe(6);
    for (const round of [1, 2, 3]) {
      const inRound = fixtures.filter((f) => f.round === round);
      expect(inRound).toHaveLength(2);
      const seen = inRound.flatMap((f) => [f.playerAId, f.playerBId]);
      expect(new Set(seen).size).toBe(4);
    }
    for (const f of fixtures) {
      expect(f).toMatchObject({ stage: 'pool', pool: 'B', slot: null });
      expect(f.playerAId).not.toBe(f.playerBId);
    }
  });

  it('pool of 3: every pair meets exactly once, 1 game per round, each player has 1 bye', () => {
    const players = ids(3);
    const fixtures = poolSchedule('C', players);
    expect(fixtures).toHaveLength(3);
    expect(new Set(fixtures.map((f) => pairKey(f.playerAId, f.playerBId))).size).toBe(3);
    expect(fixtures.map((f) => f.round).sort()).toEqual([1, 2, 3]);
    for (const p of players) {
      const roundsPlayed = fixtures.filter((f) => f.playerAId === p || f.playerBId === p).map((f) => f.round);
      expect(roundsPlayed).toHaveLength(2);
      const byes = [1, 2, 3].filter((r) => !roundsPlayed.includes(r as 1 | 2 | 3));
      expect(byes).toHaveLength(1);
    }
  });

  it.each([2, 5])('refuses a pool of %i', (n) => {
    expect(() => poolSchedule('A', ids(n))).toThrow();
  });
});

describe('drawTournament', () => {
  it.each([12, 13, 14, 15, 16])('draws %i players: every pool pair meets exactly once', (n) => {
    const { pools, fixtures } = drawTournament(ids(n), seededRng(n));
    for (const pool of POOL_IDS) {
      const members = pools[pool];
      const pf = fixtures.filter((f) => f.pool === pool);
      const expectedPairs = (members.length * (members.length - 1)) / 2;
      expect(pf).toHaveLength(expectedPairs);
      expect(new Set(pf.map((f) => pairKey(f.playerAId, f.playerBId))).size).toBe(expectedPairs);
      for (const f of pf) {
        expect(members).toContain(f.playerAId);
        expect(members).toContain(f.playerBId);
      }
    }
  });
});
