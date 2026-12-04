// Shared domain types. CONTRACT: owned by the integrator. Do not change without agreement.

export const PHASES = ['setup', 'drawn', 'r1', 'r2', 'r3', 'semis', 'final', 'finished'] as const;
export type Phase = (typeof PHASES)[number];

export const POOL_IDS = ['A', 'B', 'C', 'D'] as const;
export type PoolId = (typeof POOL_IDS)[number];

export type Stage = 'pool' | 'semi' | 'final';
export type Round = 1 | 2 | 3;

/** played: normal result. walkover: winner set, no games. void: counts for nobody. */
export type Outcome = 'played' | 'walkover' | 'void';

export const MIN_PLAYERS = 12;
export const MAX_PLAYERS = 16;

export interface Player {
  id: string;
  name: string;
  /** null before the draw */
  pool: PoolId | null;
  /** true when the player has a sign-in PIN. Set by the data layer. */
  hasPin?: boolean;
  /** Current run of played wins. Set by the page loader from the matches players may see. */
  streak?: number;
}

/** A match before it is stored (no id, no result). */
export interface Fixture {
  stage: Stage;
  /** pool matches only */
  pool: PoolId | null;
  /** pool matches only */
  round: Round | null;
  /** semi: 1 (A v D) or 2 (B v C). final: 1. pool: null */
  slot: number | null;
  playerAId: string;
  playerBId: string;
}

export interface Match extends Fixture {
  id: string;
  /** Games won. Pool played: 1–0 or 0–1. Best of 3: 2–0, 2–1 and reverse. null when no result or walkover/void. */
  gamesA: number | null;
  gamesB: number | null;
  /** null when no result yet, or void */
  winnerId: string | null;
  /** null when no result yet */
  outcome: Outcome | null;
  playedAt: Date | null;
  updatedAt: Date;
}

export interface RoundDates {
  r1: string | null; // ISO date (yyyy-mm-dd) target
  r2: string | null;
  r3: string | null;
  semis: string | null;
  final: string | null;
}

export interface TournamentSettings {
  name: string;
  phase: Phase;
  dates: RoundDates;
  /** Rules page text from the admin. Empty: the default draft shows. */
  rules: string;
}

export interface Tiebreak {
  pool: PoolId;
  winnerId: string;
}

export interface ResultSnapshot {
  gamesA: number | null;
  gamesB: number | null;
  winnerId: string | null;
  outcome: Outcome | null;
}

export interface ResultLogEntry {
  id: string;
  matchId: string;
  before: ResultSnapshot;
  after: ResultSnapshot;
  by: 'player' | 'admin';
  /** The signed-in player who made the change, when by is 'player'. */
  byPlayerId: string | null;
  changedAt: Date;
}

export interface TournamentState {
  settings: TournamentSettings;
  players: Player[];
  matches: Match[];
  tiebreaks: Tiebreak[];
}

export interface StandingRow {
  playerId: string;
  played: number;
  wins: number;
  losses: number;
  /** 1-based. Tied players that are not separated share a rank. */
  rank: number;
}

export type PoolWinner =
  | { status: 'decided'; playerId: string }
  | { status: 'pending' } // games still to play
  | { status: 'needs-playoff'; playerIds: string[] };

export interface PoolStanding {
  pool: PoolId;
  rows: StandingRow[]; // sorted by rank
  /** true when every pool match has an outcome (played, walkover or void) */
  complete: boolean;
  winner: PoolWinner;
}

export type Blocker =
  | { kind: 'player-count'; count: number }
  | { kind: 'not-drawn' }
  | { kind: 'open-game'; matchId: string }
  | { kind: 'needs-playoff'; pool: PoolId; playerIds: string[] }
  | { kind: 'missing-result'; matchId: string }
  | { kind: 'finished' };

export type ValidationResult =
  | { ok: true; winner: 'A' | 'B' }
  | { ok: false; error: string };
