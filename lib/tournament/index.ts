// Pure tournament rules. No database, no Next.js imports.
// CONTRACT: the signatures are fixed. The LOGIC session implements the bodies.
import type {
  Blocker,
  Fixture,
  Match,
  Phase,
  Player,
  PoolId,
  PoolStanding,
  Stage,
  Tiebreak,
  TournamentState,
  ValidationResult,
} from './types';

export * from './types';

/** Random draw into 4 pools of sizes floor(N/4) or ceil(N/4). Throws outside 12–16 players. rng defaults to Math.random. */
export function drawPools(playerIds: string[], rng?: () => number): Record<PoolId, string[]> {
  throw new Error('not implemented');
}

/** Round-robin for one pool (3 or 4 players) in exactly 3 rounds, circle method. A pool of 3 has 1 bye per round (no fixture for the bye). */
export function poolSchedule(pool: PoolId, playerIds: string[]): Fixture[] {
  throw new Error('not implemented');
}

/** drawPools + poolSchedule for every pool. */
export function drawTournament(
  playerIds: string[],
  rng?: () => number,
): { pools: Record<PoolId, string[]>; fixtures: Fixture[] } {
  throw new Error('not implemented');
}

/**
 * Standings for one pool. Ranking: wins, then head-to-head among tied players.
 * Walkover counts as a win/loss. Void counts for nobody. Matches with outcome null are unplayed.
 * winner: 'pending' while any pool match has outcome null; a stored tiebreak for the pool decides a tie that head-to-head cannot break.
 */
export function standings(
  pool: PoolId,
  playerIds: string[],
  matches: Match[],
  tiebreak?: Tiebreak,
): PoolStanding {
  throw new Error('not implemented');
}

/** standings() for every pool that has players, in pool order A–D. */
export function allStandings(state: TournamentState): PoolStanding[] {
  throw new Error('not implemented');
}

/** Semi 1: winner A v winner D. Semi 2: winner B v winner C. Throws if any pool winner is not decided. */
export function proposeSemis(poolStandings: PoolStanding[]): Fixture[] {
  throw new Error('not implemented');
}

/** Final from the 2 semi results (slot 1 winner = playerA). Throws if a semi has no winner. */
export function proposeFinal(matches: Match[]): Fixture {
  throw new Error('not implemented');
}

/** Pool: 1–0 or 0–1. Semi/final best of 3: 2–0, 2–1, 1–2, 0–2. */
export function validateResult(stage: Stage, gamesA: number, gamesB: number): ValidationResult {
  throw new Error('not implemented');
}

/** The phase after this one, or null when finished. */
export function nextPhase(phase: Phase): Phase | null {
  throw new Error('not implemented');
}

/**
 * What stops the admin moving to the next phase.
 * setup→drawn: player count 12–16 (drawing happens in this step).
 * drawn→r1, r1→r2, r2→r3: none (unplayed games stay open as catch-up).
 * r3→semis: every pool match has an outcome; every pool winner decided (else needs-playoff).
 * semis→final: both semis have a winner. final→finished: final has a winner. finished: 'finished'.
 */
export function canAdvance(state: TournamentState): { next: Phase | null; blockers: Blocker[] } {
  throw new Error('not implemented');
}

/** Matches players may see in this phase. Pool matches with round <= current round (all pool rounds from 'semis' on). Knockout matches as stored. Nothing before 'r1'. */
export function visibleMatches(phase: Phase, matches: Match[]): Match[] {
  throw new Error('not implemented');
}

/** Players cannot change a locked result. Pool matches lock from 'semis'. Semis lock from 'final'. Everything locks at 'finished'. */
export function isLockedForPlayers(phase: Phase, match: Match): boolean {
  throw new Error('not implemented');
}

/** Admin can change results only for the current stage's matches (pool during r1–r3, semis during semis, final during final). */
export function isLockedForAdmin(phase: Phase, match: Match): boolean {
  throw new Error('not implemented');
}

/** Name lookup helper for UI. */
export function playerName(players: Player[], id: string | null): string {
  throw new Error('not implemented');
}
