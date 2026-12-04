// Builders for tests. Not used by app code.
import type { Fixture, Match, Outcome, Phase, Player, PoolId, Tiebreak, TournamentState } from './types';

/** Deterministic rng (mulberry32). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function ids(n: number, prefix = 'p'): string[] {
  return Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
}

let counter = 0;

export function match(fixture: Partial<Fixture> & { playerAId: string; playerBId: string }, extra: Partial<Match> = {}): Match {
  counter++;
  return {
    stage: 'pool',
    pool: 'A',
    round: 1,
    slot: null,
    gamesA: null,
    gamesB: null,
    winnerId: null,
    outcome: null,
    playedAt: null,
    updatedAt: new Date(0),
    id: `m${counter}`,
    ...fixture,
    ...extra,
  };
}

/** Pool match result: winner gets 1–0. */
export function won(m: Match, winnerId: string, outcome: Outcome = 'played'): Match {
  if (outcome === 'void') return { ...m, outcome, winnerId: null, gamesA: null, gamesB: null };
  if (outcome === 'walkover') return { ...m, outcome, winnerId, gamesA: null, gamesB: null };
  const aWon = winnerId === m.playerAId;
  return { ...m, outcome, winnerId, gamesA: aWon ? 1 : 0, gamesB: aWon ? 0 : 1, playedAt: new Date(0) };
}

/** Pool match between a and b in pool A, round 1, won by `winner` (or unplayed / void). */
export function pm(a: string, b: string, winner: string | null | 'void', extra: Partial<Match> = {}): Match {
  const m = match({ playerAId: a, playerBId: b, ...extra });
  if (winner === null) return m;
  if (winner === 'void') return won(m, '', 'void');
  return won(m, winner);
}

export function fromFixtures(fixtures: Fixture[]): Match[] {
  return fixtures.map((f) => match(f));
}

export function state(
  phase: Phase,
  players: Player[],
  matches: Match[] = [],
  tiebreaks: Tiebreak[] = [],
): TournamentState {
  return {
    settings: { name: 'Test', phase, dates: { r1: null, r2: null, r3: null, semis: null, final: null }, rules: '' },
    players,
    matches,
    tiebreaks,
  };
}

export function playersFromPools(pools: Record<PoolId, string[]>): Player[] {
  return (Object.keys(pools) as PoolId[]).flatMap((pool) => pools[pool].map((id) => ({ id, name: id.toUpperCase(), pool })));
}
