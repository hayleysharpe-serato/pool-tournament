import { describe, expect, it } from 'vitest';
import {
  canAdvance,
  drawTournament,
  isLockedForAdmin,
  isLockedForPlayers,
  nextPhase,
  PHASES,
  visibleMatches,
} from './index';
import type { Match, Phase, Player } from './index';
import { fromFixtures, ids, match, playersFromPools, seededRng, state, won } from './test-helpers';

/** A drawn 13-player tournament. In each pool, the player listed first beats everyone after them. */
function drawn() {
  const { pools, fixtures } = drawTournament(ids(13), seededRng(2026));
  const players = playersFromPools(pools);
  const matches = fromFixtures(fixtures);
  const order = new Map(players.map((p) => [p.id, Object.values(pools).find((ps) => ps.includes(p.id))!.indexOf(p.id)]));
  const settle = (m: Match) => won(m, order.get(m.playerAId)! < order.get(m.playerBId)! ? m.playerAId : m.playerBId);
  return { pools, players, matches, settle };
}

const semiMatch = (slot: number, winnerId: string | null = null) =>
  match(
    { stage: 'semi', pool: null, round: null, slot, playerAId: `s${slot}a`, playerBId: `s${slot}b` },
    { winnerId, outcome: winnerId ? 'played' : null },
  );
const finalMatch = (winnerId: string | null = null) =>
  match(
    { stage: 'final', pool: null, round: null, slot: 1, playerAId: 'fa', playerBId: 'fb' },
    { winnerId, outcome: winnerId ? 'played' : null },
  );

describe('nextPhase', () => {
  it('walks every phase in order and stops at finished', () => {
    for (let i = 0; i < PHASES.length - 1; i++) expect(nextPhase(PHASES[i])).toBe(PHASES[i + 1]);
    expect(nextPhase('finished')).toBeNull();
  });
});

describe('canAdvance', () => {
  const players = (n: number): Player[] => ids(n).map((id) => ({ id, name: id, pool: null }));

  it('setup: needs 12–16 players', () => {
    expect(canAdvance(state('setup', players(11)))).toEqual({
      next: 'drawn',
      blockers: [{ kind: 'player-count', count: 11 }],
    });
    expect(canAdvance(state('setup', players(17))).blockers).toEqual([{ kind: 'player-count', count: 17 }]);
    expect(canAdvance(state('setup', players(12))).blockers).toEqual([]);
    expect(canAdvance(state('setup', players(16))).blockers).toEqual([]);
  });

  it('drawn: no blockers after a draw, not-drawn without one', () => {
    const d = drawn();
    expect(canAdvance(state('drawn', d.players, d.matches))).toEqual({ next: 'r1', blockers: [] });
    expect(canAdvance(state('drawn', players(13))).blockers).toEqual([{ kind: 'not-drawn' }]);
  });

  it.each(['r1', 'r2'] as const)('%s: open games do not block', (phase) => {
    const d = drawn();
    expect(canAdvance(state(phase, d.players, d.matches))).toEqual({ next: nextPhase(phase), blockers: [] });
  });

  it('r3: every open pool game blocks', () => {
    const d = drawn();
    const matches = d.matches.map((m, i) => (i < 3 ? m : d.settle(m)));
    const { next, blockers } = canAdvance(state('r3', d.players, matches));
    expect(next).toBe('semis');
    expect(blockers).toEqual(matches.slice(0, 3).map((m) => ({ kind: 'open-game', matchId: m.id })));
  });

  it('r3: walkover and void settle open games', () => {
    const d = drawn();
    const matches = d.matches.map((m, i) =>
      i === 0 ? won(m, m.playerAId, 'walkover') : i === 1 ? won(m, '', 'void') : d.settle(m),
    );
    expect(canAdvance(state('r3', d.players, matches)).blockers.filter((b) => b.kind === 'open-game')).toEqual([]);
  });

  it('r3: a pool that needs a play-off blocks, and a stored tiebreak clears it', () => {
    const d = drawn();
    // Pool A has 4 players (13 → 4, 3, 3, 3). Make its top 3 a circular tie.
    const [p0, p1, p2] = d.pools.A;
    const circle = new Map([
      [[p0, p1].sort().join(), p0],
      [[p1, p2].sort().join(), p1],
      [[p0, p2].sort().join(), p2],
    ]);
    const matches = d.matches.map((m) => {
      const w = m.pool === 'A' ? circle.get([m.playerAId, m.playerBId].sort().join()) : undefined;
      return w ? won(m, w) : d.settle(m);
    });
    expect(canAdvance(state('r3', d.players, matches)).blockers).toEqual([
      { kind: 'needs-playoff', pool: 'A', playerIds: [p0, p1, p2] },
    ]);
    expect(canAdvance(state('r3', d.players, matches, [{ pool: 'A', winnerId: p1 }])).blockers).toEqual([]);
  });

  it('r3: all settled with clear winners has no blockers', () => {
    const d = drawn();
    expect(canAdvance(state('r3', d.players, d.matches.map(d.settle)))).toEqual({ next: 'semis', blockers: [] });
  });

  it('semis: each semi without a winner blocks', () => {
    const s1 = semiMatch(1);
    const s2 = semiMatch(2, 's2a');
    expect(canAdvance(state('semis', [], [s1, s2]))).toEqual({
      next: 'final',
      blockers: [{ kind: 'missing-result', matchId: s1.id }],
    });
    expect(canAdvance(state('semis', [], [semiMatch(1, 's1a'), s2])).blockers).toEqual([]);
  });

  it('final: the final without a winner blocks', () => {
    const f = finalMatch();
    expect(canAdvance(state('final', [], [f]))).toEqual({
      next: 'finished',
      blockers: [{ kind: 'missing-result', matchId: f.id }],
    });
    expect(canAdvance(state('final', [], [finalMatch('fa')])).blockers).toEqual([]);
  });

  it('finished: cannot advance', () => {
    expect(canAdvance(state('finished', []))).toEqual({ next: null, blockers: [{ kind: 'finished' }] });
  });
});

describe('visibility and locks', () => {
  const pool = (round: 1 | 2 | 3) => match({ playerAId: 'a', playerBId: 'b', round });
  const r1 = pool(1);
  const r2 = pool(2);
  const r3 = pool(3);
  const semi = semiMatch(1);
  const final = finalMatch();
  const all = [r1, r2, r3, semi, final];

  const visible: Record<Phase, Match[]> = {
    setup: [],
    drawn: [],
    r1: [r1],
    r2: [r1, r2],
    r3: [r1, r2, r3],
    semis: all,
    final: all,
    finished: all,
  };

  // Knockout matches only exist once published, so visibleMatches shows them as stored.
  it.each(PHASES)('visibleMatches in %s', (phase) => {
    const stored = phase === 'semis' ? [r1, r2, r3, semi] : phase === 'final' || phase === 'finished' ? all : [r1, r2, r3];
    expect(visibleMatches(phase, stored)).toEqual(visible[phase].filter((m) => stored.includes(m)));
  });

  // Locked for players: [r1, r2, r3, semi, final]
  const playerLocks: Record<Phase, boolean[]> = {
    setup: [true, true, true, true, true],
    drawn: [true, true, true, true, true],
    r1: [false, true, true, false, false],
    r2: [false, false, true, false, false],
    r3: [false, false, false, false, false],
    semis: [true, true, true, false, false],
    final: [true, true, true, true, false],
    finished: [true, true, true, true, true],
  };

  it.each(PHASES)('isLockedForPlayers in %s', (phase) => {
    expect(all.map((m) => isLockedForPlayers(phase, m))).toEqual(playerLocks[phase]);
  });

  // Locked for admin: [pool, semi, final]
  const adminLocks: Record<Phase, boolean[]> = {
    setup: [true, true, true],
    drawn: [true, true, true],
    r1: [false, true, true],
    r2: [false, true, true],
    r3: [false, true, true],
    semis: [true, false, true],
    final: [true, true, false],
    finished: [true, true, true],
  };

  it.each(PHASES)('isLockedForAdmin in %s', (phase) => {
    expect([r1, semi, final].map((m) => isLockedForAdmin(phase, m))).toEqual(adminLocks[phase]);
    // Every pool round behaves the same for the admin.
    expect(isLockedForAdmin(phase, r3)).toBe(adminLocks[phase][0]);
  });
});
