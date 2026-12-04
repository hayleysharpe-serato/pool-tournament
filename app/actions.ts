'use server';
// Server actions. The UI calls these with typed arguments and refreshes after { ok: true }.
// Every action returns ActionResult and never throws for user errors. Error text is shown to users as is.
import { revalidatePath } from 'next/cache';
import * as data from '@/lib/data';
import { isAdmin, loginAdmin, logoutAdmin } from '@/lib/auth';
import {
  endPlayerSession,
  generatePin,
  getSignedInPlayer,
  hashPin,
  LOCK_MINUTES,
  MAX_PIN_FAILURES,
  startPlayerSession,
  verifyPin,
} from '@/lib/player-auth';
import {
  allStandings,
  canAdvance,
  drawTournament as draw,
  isLockedForAdmin,
  isLockedForPlayers,
  MAX_PLAYERS,
  MIN_PLAYERS,
  playerName,
  proposeFinal,
  proposeSemis,
  standings,
  validateResult,
} from '@/lib/tournament';
import type {
  Blocker,
  Fixture,
  Match,
  Phase,
  PoolId,
  RoundDates,
  TournamentState,
} from '@/lib/tournament/types';
import { POOL_IDS } from '@/lib/tournament/types';

export type ActionResult = { ok: true } | { ok: false; error: string };
/** For actions that create a PIN. The PIN shows once; only its hash is stored. */
export type PinResult = { ok: true; pin: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_NAME = 40;
const EMPTY_POOLS: Record<PoolId, string[]> = { A: [], B: [], C: [], D: [] };

class UserError extends Error {}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

/** Runs an action body, turns UserError into its message and anything else into a general message. */
async function run(body: () => Promise<void>): Promise<ActionResult> {
  try {
    await body();
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    console.error(e);
    return fail('Something went wrong. Try again, or ask the organiser.');
  }
}

async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new UserError('Sign in as admin first.');
}

function findMatch(state: TournamentState, matchId: string): Match {
  const match = UUID.test(matchId) ? state.matches.find((m) => m.id === matchId) : undefined;
  if (!match) throw new UserError('That match does not exist.');
  return match;
}

function describeBlocker(state: TournamentState, b: Blocker): string {
  const name = (id: string) => playerName(state.players, id);
  const vs = (matchId: string) => {
    const m = state.matches.find((x) => x.id === matchId);
    return m ? `${name(m.playerAId)} v ${name(m.playerBId)}` : 'a match';
  };
  switch (b.kind) {
    case 'player-count':
      return `The draw needs ${MIN_PLAYERS}–${MAX_PLAYERS} players. There are ${b.count}.`;
    case 'not-drawn':
      return 'Make the draw first.';
    case 'open-game':
      return `${vs(b.matchId)} has no result. Enter it, or give a walkover or void.`;
    case 'needs-playoff':
      return `Pool ${b.pool} is tied (${b.playerIds.map(name).join(', ')}). Enter the play-off winner.`;
    case 'missing-result':
      return `${vs(b.matchId)} has no result.`;
    case 'finished':
      return 'The tournament is finished.';
  }
}

/** The fixtures that publishing the next phase stores. Empty for phases that only reveal. */
function nextFixtures(state: TournamentState): Fixture[] {
  switch (state.settings.phase) {
    case 'r3':
      return proposeSemis(allStandings(state));
    case 'semis':
      return [proposeFinal(state.matches)];
    default:
      return [];
  }
}

/** Removes the draw and returns to setup. Used when the player list changes after a draw. */
async function undoDraw(phase: Phase): Promise<void> {
  if (phase === 'drawn') {
    await data.saveDraw(EMPTY_POOLS, []);
    await data.setPhase('setup');
  }
}

// ---- Players ----

const WRONG_SIGN_IN = 'That name and PIN do not match. Check them, or ask the organiser for a new PIN.';

export async function playerLogin(input: { name: string; pin: string }): Promise<ActionResult> {
  return run(async () => {
    const pin = String(input.pin ?? '').trim();
    const player = await data.getPlayerCredentials(String(input.name ?? ''));
    if (!player || !player.pinHash) throw new UserError(WRONG_SIGN_IN);
    const now = Date.now();
    if (player.pinLockedUntil && player.pinLockedUntil.getTime() > now) {
      const minutes = Math.ceil((player.pinLockedUntil.getTime() - now) / 60_000);
      throw new UserError(`Too many wrong PINs. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
    }
    if (!/^\d{6}$/.test(pin) || !verifyPin(pin, player.pinHash)) {
      const lock = player.pinFailures + 1 >= MAX_PIN_FAILURES ? new Date(now + LOCK_MINUTES * 60_000) : null;
      await data.recordPinFailure(player.id, lock);
      throw new UserError(lock ? `Too many wrong PINs. Try again in ${LOCK_MINUTES} minutes.` : WRONG_SIGN_IN);
    }
    await data.recordPinSuccess(player.id);
    await startPlayerSession(player.id, player.sessionVersion);
  });
}

export async function playerLogout(): Promise<ActionResult> {
  return run(async () => {
    await endPlayerSession();
  });
}

/** Pool: gamesA/gamesB 1–0 or 0–1. Knockout: best of 3. Refused if the match is hidden or locked for players. */
export async function submitResult(input: { matchId: string; gamesA: number; gamesB: number }): Promise<ActionResult> {
  return run(async () => {
    const player = await getSignedInPlayer();
    if (!player) throw new UserError('Sign in first.');
    const state = await data.getState();
    const match = findMatch(state, input.matchId);
    if (match.playerAId !== player.id && match.playerBId !== player.id) {
      throw new UserError('You can only enter results for your own matches.');
    }
    if (isLockedForPlayers(state.settings.phase, match)) {
      throw new UserError('This result is locked. Ask the organiser to change it.');
    }
    const check = validateResult(match.stage, input.gamesA, input.gamesB);
    if (!check.ok) throw new UserError(check.error);
    await data.setResult(
      match.id,
      {
        gamesA: input.gamesA,
        gamesB: input.gamesB,
        winnerId: check.winner === 'A' ? match.playerAId : match.playerBId,
        outcome: 'played',
      },
      'player',
      player.id,
    );
  });
}

// ---- Admin ----

export async function adminLogin(password: string): Promise<ActionResult> {
  return run(async () => {
    if (!process.env.ADMIN_PASSWORD) throw new UserError('No admin password is set on the server.');
    if (!(await loginAdmin(String(password ?? '')))) throw new UserError('Wrong password.');
  });
}

export async function adminLogout(): Promise<ActionResult> {
  return run(async () => {
    await logoutAdmin();
  });
}

/** Only in 'setup' or 'drawn'. Adding a player in 'drawn' removes the draw. */
export async function addPlayer(name: string): Promise<PinResult> {
  let pin = '';
  const result = await run(async () => {
    await requireAdmin();
    const clean = String(name ?? '').trim().replace(/\s+/g, ' ');
    if (!clean) throw new UserError('Enter a name.');
    if (clean.length > MAX_NAME) throw new UserError(`Use ${MAX_NAME} characters or fewer.`);
    const state = await data.getState();
    const { phase } = state.settings;
    if (phase !== 'setup' && phase !== 'drawn') throw new UserError('You can only add players before Round 1 is published.');
    if (state.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
      throw new UserError(`${clean} is already in the list.`);
    }
    if (state.players.length >= MAX_PLAYERS) throw new UserError(`The limit is ${MAX_PLAYERS} players.`);
    await undoDraw(phase);
    const player = await data.addPlayer(clean);
    pin = generatePin();
    await data.setPlayerPin(player.id, hashPin(pin));
  });
  return result.ok ? { ok: true, pin } : result;
}

/** Gives a player a new PIN and signs them out on every device. The PIN shows once. */
export async function newPlayerPin(playerId: string): Promise<PinResult> {
  let pin = '';
  const result = await run(async () => {
    await requireAdmin();
    const state = await data.getState();
    if (!UUID.test(playerId) || !state.players.some((p) => p.id === playerId)) {
      throw new UserError('That player does not exist.');
    }
    pin = generatePin();
    await data.setPlayerPin(playerId, hashPin(pin));
  });
  return result.ok ? { ok: true, pin } : result;
}

/** Only in 'setup' or 'drawn'. Removing a player in 'drawn' removes the draw and goes back to 'setup'. */
export async function removePlayer(playerId: string): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const state = await data.getState();
    const { phase } = state.settings;
    if (phase !== 'setup' && phase !== 'drawn') throw new UserError('You can only remove players before Round 1 is published.');
    if (!UUID.test(playerId) || !state.players.some((p) => p.id === playerId)) {
      throw new UserError('That player does not exist.');
    }
    await undoDraw(phase);
    await data.removePlayer(playerId);
  });
}

export async function updateSettings(input: {
  name?: string;
  dates?: Partial<RoundDates>;
  rules?: string;
}): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const patch: { name?: string; dates?: Partial<RoundDates>; rules?: string } = {};
    if (input.rules !== undefined) {
      const rules = String(input.rules).replace(/\r\n/g, '\n').trim();
      if (rules.length > 20_000) throw new UserError('The rules are too long. Use 20,000 characters or fewer.');
      patch.rules = rules;
    }
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name) throw new UserError('Enter a tournament name.');
      if (name.length > 80) throw new UserError('Use 80 characters or fewer for the name.');
      patch.name = name;
    }
    if (input.dates) {
      const dates: Partial<RoundDates> = {};
      for (const key of ['r1', 'r2', 'r3', 'semis', 'final'] as const) {
        const value = input.dates[key];
        if (value === undefined) continue;
        if (value !== null && value !== '' && !ISO_DATE.test(value)) throw new UserError('Dates must be in the form yyyy-mm-dd.');
        dates[key] = value || null;
      }
      patch.dates = dates;
    }
    await data.updateSettings(patch);
  });
}

/** Draw or re-draw. Allowed in 'setup' and 'drawn'. Moves phase to 'drawn'. */
export async function drawTournament(): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const state = await data.getState();
    const { phase } = state.settings;
    if (phase !== 'setup' && phase !== 'drawn') throw new UserError('The draw is fixed once Round 1 is published.');
    const count = state.players.length;
    if (count < MIN_PLAYERS || count > MAX_PLAYERS) {
      throw new UserError(`The draw needs ${MIN_PLAYERS}–${MAX_PLAYERS} players. There are ${count}.`);
    }
    const { pools, fixtures } = draw(state.players.map((p) => p.id));
    await data.saveDraw(pools, fixtures);
    await data.setPhase('drawn');
  });
}

/** What publishing the next phase would do: the blockers and, for semis/final, the proposed fixtures. */
export async function previewNextPhase(): Promise<
  { ok: true; next: Phase | null; blockers: Blocker[]; fixtures: Fixture[] } | { ok: false; error: string }
> {
  try {
    if (!(await isAdmin())) return fail('Sign in as admin first.') as { ok: false; error: string };
    const state = await data.getState();
    const { next, blockers } = canAdvance(state);
    const fixtures = blockers.length === 0 ? nextFixtures(state) : [];
    return { ok: true, next, blockers, fixtures };
  } catch (e) {
    console.error(e);
    return { ok: false, error: 'Something went wrong. Try again.' };
  }
}

/** Publish the next phase. Refused while blockers exist. From 'setup' use drawTournament instead. */
export async function advancePhase(): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const state = await data.getState();
    const { phase } = state.settings;
    if (phase === 'setup') throw new UserError('Make the draw first.');
    const { next, blockers } = canAdvance(state);
    if (blockers.length > 0) throw new UserError(describeBlocker(state, blockers[0]));
    if (!next) throw new UserError('The tournament is finished.');
    const fixtures = nextFixtures(state);
    // Guard against a double click storing the knockout matches twice.
    const stage = fixtures[0]?.stage;
    if (stage && state.matches.some((m) => m.stage === stage)) {
      throw new UserError('These matches are already published. Refresh the page.');
    }
    if (fixtures.length > 0) await data.insertMatches(fixtures);
    await data.setPhase(next);
  });
}

/** Admin sets or corrects a result in the current stage. outcome 'walkover' needs winnerId; 'void' has no winner. */
export async function adminSetResult(input: {
  matchId: string;
  outcome: 'played' | 'walkover' | 'void';
  gamesA?: number;
  gamesB?: number;
  winnerId?: string;
}): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const state = await data.getState();
    const match = findMatch(state, input.matchId);
    if (isLockedForAdmin(state.settings.phase, match)) {
      throw new UserError('This stage is closed, so this result cannot change.');
    }
    switch (input.outcome) {
      case 'played': {
        const gamesA = Number(input.gamesA);
        const gamesB = Number(input.gamesB);
        const check = validateResult(match.stage, gamesA, gamesB);
        if (!check.ok) throw new UserError(check.error);
        const winnerId = check.winner === 'A' ? match.playerAId : match.playerBId;
        await data.setResult(match.id, { gamesA, gamesB, winnerId, outcome: 'played' }, 'admin');
        return;
      }
      case 'walkover': {
        if (input.winnerId !== match.playerAId && input.winnerId !== match.playerBId) {
          throw new UserError('Pick which player gets the walkover.');
        }
        await data.setResult(match.id, { gamesA: null, gamesB: null, winnerId: input.winnerId, outcome: 'walkover' }, 'admin');
        return;
      }
      case 'void': {
        if (match.stage !== 'pool') throw new UserError('A knockout match needs a winner. Use a walkover instead.');
        await data.setResult(match.id, { gamesA: null, gamesB: null, winnerId: null, outcome: 'void' }, 'admin');
        return;
      }
      default:
        throw new UserError('Pick played, walkover or void.');
    }
  });
}

/** Remove a result (back to unplayed). Current stage only. */
export async function adminClearResult(matchId: string): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const state = await data.getState();
    const match = findMatch(state, matchId);
    if (isLockedForAdmin(state.settings.phase, match)) {
      throw new UserError('This stage is closed, so this result cannot change.');
    }
    await data.setResult(match.id, { gamesA: null, gamesB: null, winnerId: null, outcome: null }, 'admin');
  });
}

export async function setTiebreak(input: { pool: PoolId; winnerId: string }): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    if (!POOL_IDS.includes(input.pool)) throw new UserError('That pool does not exist.');
    const state = await data.getState();
    const { phase } = state.settings;
    if (phase !== 'r1' && phase !== 'r2' && phase !== 'r3') throw new UserError('The pools are closed.');
    const ids = state.players.filter((p) => p.pool === input.pool).map((p) => p.id);
    const s = standings(input.pool, ids, state.matches);
    if (s.winner.status !== 'needs-playoff') throw new UserError(`Pool ${input.pool} does not need a play-off.`);
    if (!s.winner.playerIds.includes(input.winnerId)) throw new UserError('Pick one of the tied players.');
    await data.setTiebreak(input.pool, input.winnerId);
  });
}

/** Wipe players, matches, tiebreaks and log. Needs confirm === 'RESET'. */
export async function resetTournament(confirm: string): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    if (confirm !== 'RESET') throw new UserError('Type RESET to confirm.');
    await data.resetTournament();
  });
}
