'use server';
// Server actions. CONTRACT: the signatures are fixed. The INTEGRATOR implements the bodies.
// The UI session calls these. Each returns ActionResult and never throws for user errors.
import type { Blocker, Fixture, Phase, PoolId, RoundDates } from '@/lib/tournament/types';

export type ActionResult = { ok: true } | { ok: false; error: string };

// ---- Players (no sign-in) ----

/** Pool: gamesA/gamesB 1–0 or 0–1. Knockout: best of 3. Refused if the match is hidden or locked for players. */
export async function submitResult(input: { matchId: string; gamesA: number; gamesB: number }): Promise<ActionResult> {
  throw new Error('not implemented');
}

// ---- Admin (all check the admin cookie) ----

export async function adminLogin(password: string): Promise<ActionResult> {
  throw new Error('not implemented');
}

export async function adminLogout(): Promise<ActionResult> {
  throw new Error('not implemented');
}

export async function addPlayer(name: string): Promise<ActionResult> {
  throw new Error('not implemented');
}

/** Only in 'setup' or 'drawn'. Removing a player in 'drawn' sends the phase back to 'setup'. */
export async function removePlayer(playerId: string): Promise<ActionResult> {
  throw new Error('not implemented');
}

export async function updateSettings(input: { name?: string; dates?: Partial<RoundDates> }): Promise<ActionResult> {
  throw new Error('not implemented');
}

/** Draw or re-draw. Allowed in 'setup' and 'drawn'. Moves phase to 'drawn'. */
export async function drawTournament(): Promise<ActionResult> {
  throw new Error('not implemented');
}

/** What publishing the next phase would do: the blockers and, for semis/final, the proposed fixtures. */
export async function previewNextPhase(): Promise<
  { ok: true; next: Phase | null; blockers: Blocker[]; fixtures: Fixture[] } | { ok: false; error: string }
> {
  throw new Error('not implemented');
}

/** Publish the next phase. Refused while blockers exist. From 'setup' use drawTournament instead. */
export async function advancePhase(): Promise<ActionResult> {
  throw new Error('not implemented');
}

/** Admin sets or corrects a result in the current stage. outcome 'walkover' needs winnerId; 'void' has no winner. */
export async function adminSetResult(input: {
  matchId: string;
  outcome: 'played' | 'walkover' | 'void';
  gamesA?: number;
  gamesB?: number;
  winnerId?: string;
}): Promise<ActionResult> {
  throw new Error('not implemented');
}

/** Remove a result (back to unplayed). Current stage only. */
export async function adminClearResult(matchId: string): Promise<ActionResult> {
  throw new Error('not implemented');
}

export async function setTiebreak(input: { pool: PoolId; winnerId: string }): Promise<ActionResult> {
  throw new Error('not implemented');
}

/** Wipe players, matches, tiebreaks and log. Needs confirm === 'RESET'. */
export async function resetTournament(confirm: string): Promise<ActionResult> {
  throw new Error('not implemented');
}
