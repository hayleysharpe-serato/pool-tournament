import { describe, expect, it } from 'vitest';
import { playerName, proposeFinal, proposeSemis, validateResult } from './index';
import type { PoolStanding } from './index';
import { match } from './test-helpers';

const decided = (pool: PoolStanding['pool'], playerId: string): PoolStanding => ({
  pool,
  rows: [],
  complete: true,
  winner: { status: 'decided', playerId },
});

describe('proposeSemis', () => {
  it('pairs winner A v winner D and winner B v winner C', () => {
    const semis = proposeSemis([decided('C', 'c'), decided('A', 'a'), decided('D', 'd'), decided('B', 'b')]);
    expect(semis).toEqual([
      { stage: 'semi', pool: null, round: null, slot: 1, playerAId: 'a', playerBId: 'd' },
      { stage: 'semi', pool: null, round: null, slot: 2, playerAId: 'b', playerBId: 'c' },
    ]);
  });

  it('throws when a pool winner is pending or needs a play-off', () => {
    const base = [decided('A', 'a'), decided('B', 'b'), decided('C', 'c')];
    expect(() => proposeSemis([...base, { ...decided('D', 'd'), winner: { status: 'pending' } }])).toThrow(/D/);
    expect(() =>
      proposeSemis([...base, { ...decided('D', 'd'), winner: { status: 'needs-playoff', playerIds: ['d', 'e'] } }]),
    ).toThrow(/D/);
  });

  it('throws when a pool is missing', () => {
    expect(() => proposeSemis([decided('A', 'a'), decided('B', 'b'), decided('C', 'c')])).toThrow(/D/);
  });
});

describe('proposeFinal', () => {
  const semi = (slot: number, a: string, b: string, winnerId: string | null) =>
    match(
      { stage: 'semi', pool: null, round: null, slot, playerAId: a, playerBId: b },
      { winnerId, outcome: winnerId ? 'played' : null },
    );

  it('puts the semi 1 winner as player A', () => {
    const final = proposeFinal([semi(2, 'b', 'c', 'c'), semi(1, 'a', 'd', 'd')]);
    expect(final).toEqual({ stage: 'final', pool: null, round: null, slot: 1, playerAId: 'd', playerBId: 'c' });
  });

  it('throws when a semi has no winner or is missing', () => {
    expect(() => proposeFinal([semi(1, 'a', 'd', 'a'), semi(2, 'b', 'c', null)])).toThrow(/2/);
    expect(() => proposeFinal([semi(1, 'a', 'd', 'a')])).toThrow(/2/);
  });
});

describe('validateResult', () => {
  it.each([
    [1, 0, 'A'],
    [0, 1, 'B'],
  ] as const)('pool %i–%i is valid, winner %s', (a, b, w) => {
    expect(validateResult('pool', a, b)).toEqual({ ok: true, winner: w });
  });

  it.each([
    [0, 0],
    [1, 1],
    [2, 0],
    [2, 1],
    [-1, 0],
    [0.5, 0],
  ])('pool %s–%s is invalid', (a, b) => {
    expect(validateResult('pool', a, b).ok).toBe(false);
  });

  for (const stage of ['semi', 'final'] as const) {
    it.each([
      [2, 0, 'A'],
      [2, 1, 'A'],
      [1, 2, 'B'],
      [0, 2, 'B'],
    ] as const)(`${stage} %i–%i is valid, winner %s`, (a, b, w) => {
      expect(validateResult(stage, a, b)).toEqual({ ok: true, winner: w });
    });

    it.each([
      [1, 0],
      [0, 1],
      [2, 2],
      [3, 0],
      [3, 1],
      [1, 1],
      [0, 0],
      [-2, 0],
      [2, Number.NaN],
    ])(`${stage} %s–%s is invalid`, (a, b) => {
      const r = validateResult(stage, a, b);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBeTruthy();
    });
  }
});

describe('playerName', () => {
  const players = [{ id: 'p1', name: 'Alex', pool: 'A' as const }];
  it('finds the name, and handles null and unknown ids', () => {
    expect(playerName(players, 'p1')).toBe('Alex');
    expect(playerName(players, null)).toBe('');
    expect(playerName(players, 'nope')).toBe('Unknown player');
  });
});
