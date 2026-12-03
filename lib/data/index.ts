// Data access. Server-only. Uses PGlite when DATABASE_URL is not set, Neon when it is.
// CONTRACT: the signatures are fixed. The DATA session implements the bodies.
import 'server-only';
import type {
  Fixture,
  Match,
  Phase,
  Player,
  PoolId,
  ResultLogEntry,
  ResultSnapshot,
  RoundDates,
  TournamentState,
} from '@/lib/tournament/types';

/** Everything the pages and actions need, in one read. Creates the single tournament row on first call. */
export async function getState(): Promise<TournamentState> {
  throw new Error('not implemented');
}

export async function addPlayer(name: string): Promise<Player> {
  throw new Error('not implemented');
}

export async function removePlayer(id: string): Promise<void> {
  throw new Error('not implemented');
}

export async function updateSettings(patch: { name?: string; dates?: Partial<RoundDates> }): Promise<void> {
  throw new Error('not implemented');
}

export async function setPhase(phase: Phase): Promise<void> {
  throw new Error('not implemented');
}

/** In one transaction: set every player's pool, delete all matches and tiebreaks, insert the pool fixtures. */
export async function saveDraw(pools: Record<PoolId, string[]>, fixtures: Fixture[]): Promise<void> {
  throw new Error('not implemented');
}

/** Insert knockout fixtures (semis or final). */
export async function insertMatches(fixtures: Fixture[]): Promise<Match[]> {
  throw new Error('not implemented');
}

/** Set a result and append a result_log row with the before and after values, in one transaction. Sets playedAt when outcome is not null. */
export async function setResult(matchId: string, result: ResultSnapshot, by: 'player' | 'admin'): Promise<void> {
  throw new Error('not implemented');
}

export async function setTiebreak(pool: PoolId, winnerId: string): Promise<void> {
  throw new Error('not implemented');
}

/** Newest first. */
export async function getResultLog(): Promise<ResultLogEntry[]> {
  throw new Error('not implemented');
}

/** Delete all players, matches, tiebreaks and log rows. Phase back to 'setup'. Keeps name and dates. */
export async function resetTournament(): Promise<void> {
  throw new Error('not implemented');
}
