import { describe, expect, it } from 'vitest';
import { allStandings, standings } from './index';
import { pm, state } from './test-helpers';

const rankOf = (s: ReturnType<typeof standings>) => Object.fromEntries(s.rows.map((r) => [r.playerId, r.rank]));

describe('standings', () => {
  it('ranks by wins and decides a clear winner', () => {
    const s = standings('A', ['a', 'b', 'c', 'd'], [
      pm('a', 'b', 'a'),
      pm('a', 'c', 'a'),
      pm('a', 'd', 'a'),
      pm('b', 'c', 'b'),
      pm('b', 'd', 'b'),
      pm('c', 'd', 'c'),
    ]);
    expect(s.rows.map((r) => [r.playerId, r.played, r.wins, r.losses, r.rank])).toEqual([
      ['a', 3, 3, 0, 1],
      ['b', 3, 2, 1, 2],
      ['c', 3, 1, 2, 3],
      ['d', 3, 0, 3, 4],
    ]);
    expect(s.complete).toBe(true);
    expect(s.winner).toEqual({ status: 'decided', playerId: 'a' });
  });

  it('is pending while any match has no outcome', () => {
    const s = standings('A', ['a', 'b', 'c'], [pm('a', 'b', 'a'), pm('a', 'c', 'a'), pm('b', 'c', null)]);
    expect(s.complete).toBe(false);
    expect(s.winner).toEqual({ status: 'pending' });
    expect(rankOf(s).a).toBe(1);
  });

  it('is pending with no matches', () => {
    const s = standings('A', ['a', 'b', 'c'], []);
    expect(s.complete).toBe(false);
    expect(s.winner).toEqual({ status: 'pending' });
  });

  it('counts a walkover as a win and a loss', () => {
    const s = standings('A', ['a', 'b', 'c'], [
      pm('a', 'b', null, { outcome: 'walkover', winnerId: 'b' }),
      pm('a', 'c', 'a'),
      pm('b', 'c', 'b'),
    ]);
    const b = s.rows.find((r) => r.playerId === 'b')!;
    const a = s.rows.find((r) => r.playerId === 'a')!;
    expect(b).toMatchObject({ played: 2, wins: 2, losses: 0, rank: 1 });
    expect(a).toMatchObject({ played: 2, wins: 1, losses: 1, rank: 2 });
    expect(s.winner).toEqual({ status: 'decided', playerId: 'b' });
  });

  it('counts a void match for nobody but treats it as settled', () => {
    const s = standings('A', ['a', 'b', 'c'], [pm('a', 'b', 'void'), pm('a', 'c', 'a'), pm('b', 'c', 'c')]);
    const a = s.rows.find((r) => r.playerId === 'a')!;
    const b = s.rows.find((r) => r.playerId === 'b')!;
    expect(a).toMatchObject({ played: 1, wins: 1, losses: 0 });
    expect(b).toMatchObject({ played: 1, wins: 0, losses: 1 });
    expect(s.complete).toBe(true);
    // a and c both have 1 win. Head-to-head: a beat c.
    expect(s.winner).toEqual({ status: 'decided', playerId: 'a' });
  });

  it('breaks a 2-way tie on head-to-head', () => {
    // a and b on 2 wins. b beat a.
    const s = standings('A', ['a', 'b', 'c', 'd'], [
      pm('a', 'b', 'b'),
      pm('a', 'c', 'a'),
      pm('a', 'd', 'a'),
      pm('b', 'c', 'c'),
      pm('b', 'd', 'b'),
      pm('c', 'd', 'd'),
    ]);
    expect(rankOf(s)).toMatchObject({ b: 1, a: 2 });
    expect(s.rows[0].playerId).toBe('b');
    expect(s.winner).toEqual({ status: 'decided', playerId: 'b' });
  });

  it('a 2-way tie whose head-to-head is void needs a play-off', () => {
    const s = standings('A', ['a', 'b', 'c'], [pm('a', 'b', 'void'), pm('a', 'c', 'a'), pm('b', 'c', 'b')]);
    expect(rankOf(s)).toEqual({ a: 1, b: 1, c: 3 });
    expect(s.winner).toEqual({ status: 'needs-playoff', playerIds: ['a', 'b'] });
  });

  describe('3-way circular tie', () => {
    // a beat b, b beat c, c beat a. All beat d.
    const matches = [
      pm('a', 'b', 'a'),
      pm('b', 'c', 'b'),
      pm('a', 'c', 'c'),
      pm('a', 'd', 'a'),
      pm('b', 'd', 'b'),
      pm('c', 'd', 'c'),
    ];

    it('shares rank 1 and needs a play-off', () => {
      const s = standings('A', ['a', 'b', 'c', 'd'], matches);
      expect(rankOf(s)).toEqual({ a: 1, b: 1, c: 1, d: 4 });
      expect(s.winner).toEqual({ status: 'needs-playoff', playerIds: ['a', 'b', 'c'] });
    });

    it('a stored tiebreak decides it', () => {
      const s = standings('A', ['a', 'b', 'c', 'd'], matches, { pool: 'A', winnerId: 'c' });
      expect(s.winner).toEqual({ status: 'decided', playerId: 'c' });
      expect(rankOf(s)).toEqual({ c: 1, a: 2, b: 2, d: 4 });
      expect(s.rows[0].playerId).toBe('c');
    });

    it('ignores a tiebreak for another pool or for a player outside the tie', () => {
      expect(standings('A', ['a', 'b', 'c', 'd'], matches, { pool: 'B', winnerId: 'c' }).winner.status).toBe(
        'needs-playoff',
      );
      expect(standings('A', ['a', 'b', 'c', 'd'], matches, { pool: 'A', winnerId: 'd' }).winner.status).toBe(
        'needs-playoff',
      );
    });

    it('ignores a tiebreak while games are still open', () => {
      const open = [...matches.slice(0, 5), pm('c', 'd', null)];
      const s = standings('A', ['a', 'b', 'c', 'd'], open, { pool: 'A', winnerId: 'c' });
      expect(s.winner).toEqual({ status: 'pending' });
    });
  });

  it('ranks the rest of a 3-way tie again when head-to-head only drops one player', () => {
    // d 2 wins. a, b, c 1 win each. Among a, b, c: a beat c, b beat c, a v b void.
    // c drops to 4th. a and b go again on their own head-to-head (void), so they share 2nd.
    const s = standings('A', ['a', 'b', 'c', 'd'], [
      pm('a', 'b', 'void'),
      pm('a', 'c', 'a'),
      pm('b', 'c', 'b'),
      pm('a', 'd', 'd'),
      pm('b', 'd', 'd'),
      pm('c', 'd', 'c'),
    ]);
    expect(rankOf(s)).toEqual({ d: 1, a: 2, b: 2, c: 4 });
    expect(s.winner).toEqual({ status: 'decided', playerId: 'd' });
  });

  it('ranks two separate ties on head-to-head', () => {
    // a 2, b 2, c 1, d 1. a beat b. d beat c.
    const s = standings('A', ['a', 'b', 'c', 'd'], [
      pm('a', 'b', 'a'),
      pm('a', 'c', 'c'),
      pm('a', 'd', 'a'),
      pm('b', 'c', 'b'),
      pm('b', 'd', 'b'),
      pm('c', 'd', 'd'),
    ]);
    expect(rankOf(s)).toEqual({ a: 1, b: 2, d: 3, c: 4 });
  });

  it('ignores matches from other pools and stages', () => {
    const s = standings('A', ['a', 'b', 'c'], [
      pm('a', 'b', 'a'),
      pm('a', 'c', 'a'),
      pm('b', 'c', 'b'),
      pm('b', 'x', 'b', { pool: 'B' }),
      pm('a', 'b', 'b', { stage: 'semi', pool: null, round: null, slot: 1 }),
    ]);
    expect(s.rows.find((r) => r.playerId === 'b')).toMatchObject({ played: 2, wins: 1 });
  });
});

describe('allStandings', () => {
  it('returns pools with players in order A–D and uses each pool’s tiebreak', () => {
    const players = [
      { id: 'd1', name: 'D1', pool: 'D' as const },
      { id: 'a1', name: 'A1', pool: 'A' as const },
      { id: 'a2', name: 'A2', pool: 'A' as const },
      { id: 'a3', name: 'A3', pool: 'A' as const },
      { id: 'd2', name: 'D2', pool: 'D' as const },
      { id: 'd3', name: 'D3', pool: 'D' as const },
    ];
    const matches = [
      pm('a1', 'a2', 'a1'),
      pm('a2', 'a3', 'a2'),
      pm('a1', 'a3', 'a3'),
      pm('d1', 'd2', 'd1', { pool: 'D' }),
      pm('d1', 'd3', 'd1', { pool: 'D' }),
      pm('d2', 'd3', 'd2', { pool: 'D' }),
    ];
    const result = allStandings(state('r3', players, matches, [{ pool: 'A', winnerId: 'a2' }]));
    expect(result.map((s) => s.pool)).toEqual(['A', 'D']);
    expect(result[0].winner).toEqual({ status: 'decided', playerId: 'a2' });
    expect(result[1].winner).toEqual({ status: 'decided', playerId: 'd1' });
  });
});
