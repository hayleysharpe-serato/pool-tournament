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
import { MAX_PLAYERS, MIN_PLAYERS, PHASES, POOL_IDS } from './types';
import { counts, rankPlayers } from './ranking';

export * from './types';

/** Random draw into 4 pools of sizes floor(N/4) or ceil(N/4). Throws outside 12–16 players. rng defaults to Math.random. */
export function drawPools(playerIds: string[], rng?: () => number): Record<PoolId, string[]> {
  const n = playerIds.length;
  if (n < MIN_PLAYERS || n > MAX_PLAYERS) {
    throw new Error(`The draw needs ${MIN_PLAYERS}–${MAX_PLAYERS} players. It has ${n}.`);
  }
  if (new Set(playerIds).size !== n) throw new Error('The draw has a duplicate player id.');
  const random = rng ?? Math.random;
  const shuffled = playerIds.slice();
  // Fisher–Yates shuffle.
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  // The first N % 4 pools get one more player: 13 → A 4, B 3, C 3, D 3.
  const base = Math.floor(n / 4);
  const extra = n % 4;
  const pools = { A: [], B: [], C: [], D: [] } as Record<PoolId, string[]>;
  let next = 0;
  POOL_IDS.forEach((id, i) => {
    const size = base + (i < extra ? 1 : 0);
    pools[id] = shuffled.slice(next, next + size);
    next += size;
  });
  return pools;
}

/** Round-robin for one pool (3 or 4 players) in exactly 3 rounds, circle method. A pool of 3 has 1 bye per round (no fixture for the bye). */
export function poolSchedule(pool: PoolId, playerIds: string[]): Fixture[] {
  if (playerIds.length !== 3 && playerIds.length !== 4) {
    throw new Error(`A pool needs 3 or 4 players. Pool ${pool} has ${playerIds.length}.`);
  }
  // Circle method: slot 0 stays fixed, slots 1–3 rotate. null is the bye.
  const slots: (string | null)[] = [...playerIds];
  if (slots.length === 3) slots.push(null);
  const [fixed] = slots;
  let ring = slots.slice(1);
  const fixtures: Fixture[] = [];
  for (const round of [1, 2, 3] as const) {
    // Pairs: fixed v ring[last], ring[0] v ring[1].
    const pairs: [string | null, string | null][] = [
      [fixed, ring[2]],
      [ring[0], ring[1]],
    ];
    for (const [a, b] of pairs) {
      if (a === null || b === null) continue;
      fixtures.push({ stage: 'pool', pool, round, slot: null, playerAId: a, playerBId: b });
    }
    ring = [ring[2], ring[0], ring[1]];
  }
  return fixtures;
}

/** drawPools + poolSchedule for every pool. */
export function drawTournament(
  playerIds: string[],
  rng?: () => number,
): { pools: Record<PoolId, string[]>; fixtures: Fixture[] } {
  const pools = drawPools(playerIds, rng);
  const fixtures = POOL_IDS.flatMap((id) => poolSchedule(id, pools[id]));
  return { pools, fixtures };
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
  const ids = new Set(playerIds);
  const poolMatches = matches.filter(
    (m) => m.stage === 'pool' && m.pool === pool && ids.has(m.playerAId) && ids.has(m.playerBId),
  );
  const complete = poolMatches.length > 0 && poolMatches.every((m) => m.outcome !== null);

  const ranks = rankPlayers(playerIds, poolMatches);
  const topGroup = playerIds.filter((id) => ranks.get(id) === 1);

  // A stored tiebreak puts its winner first when the top group is still level after head-to-head.
  const tiebreakApplies =
    complete &&
    topGroup.length > 1 &&
    tiebreak !== undefined &&
    tiebreak.pool === pool &&
    topGroup.includes(tiebreak.winnerId);
  if (tiebreakApplies) {
    for (const id of topGroup) ranks.set(id, id === tiebreak.winnerId ? 1 : 2);
  }

  const rows = playerIds.map((playerId) => {
    let wins = 0;
    let losses = 0;
    for (const m of poolMatches) {
      if (!counts(m) || (m.playerAId !== playerId && m.playerBId !== playerId)) continue;
      if (m.winnerId === playerId) wins++;
      else losses++;
    }
    return { playerId, played: wins + losses, wins, losses, rank: ranks.get(playerId) ?? playerIds.length };
  });
  const order = new Map(playerIds.map((id, i) => [id, i]));
  rows.sort((a, b) => a.rank - b.rank || (order.get(a.playerId) ?? 0) - (order.get(b.playerId) ?? 0));

  let winner: PoolStanding['winner'];
  if (!complete) winner = { status: 'pending' };
  else if (tiebreakApplies) winner = { status: 'decided', playerId: tiebreak.winnerId };
  else if (topGroup.length === 1) winner = { status: 'decided', playerId: topGroup[0] };
  else winner = { status: 'needs-playoff', playerIds: topGroup };

  return { pool, rows, complete, winner };
}

/** standings() for every pool that has players, in pool order A–D. */
export function allStandings(state: TournamentState): PoolStanding[] {
  const result: PoolStanding[] = [];
  for (const pool of POOL_IDS) {
    const ids = state.players.filter((p) => p.pool === pool).map((p) => p.id);
    if (ids.length === 0) continue;
    const tiebreak = state.tiebreaks.find((t) => t.pool === pool);
    result.push(standings(pool, ids, state.matches, tiebreak));
  }
  return result;
}

/** Semi 1: winner A v winner D. Semi 2: winner B v winner C. Throws if any pool winner is not decided. */
export function proposeSemis(poolStandings: PoolStanding[]): Fixture[] {
  const winnerOf = (pool: PoolId): string => {
    const s = poolStandings.find((p) => p.pool === pool);
    if (!s) throw new Error(`Pool ${pool} has no standings.`);
    if (s.winner.status !== 'decided') throw new Error(`Pool ${pool} winner is not decided (${s.winner.status}).`);
    return s.winner.playerId;
  };
  const semi = (slot: number, a: PoolId, b: PoolId): Fixture => ({
    stage: 'semi',
    pool: null,
    round: null,
    slot,
    playerAId: winnerOf(a),
    playerBId: winnerOf(b),
  });
  return [semi(1, 'A', 'D'), semi(2, 'B', 'C')];
}

/** Final from the 2 semi results (slot 1 winner = playerA). Throws if a semi has no winner. */
export function proposeFinal(matches: Match[]): Fixture {
  const winnerOf = (slot: number): string => {
    const m = matches.find((x) => x.stage === 'semi' && x.slot === slot);
    if (!m) throw new Error(`Semi-final ${slot} does not exist.`);
    if (m.winnerId === null) throw new Error(`Semi-final ${slot} has no winner.`);
    return m.winnerId;
  };
  return { stage: 'final', pool: null, round: null, slot: 1, playerAId: winnerOf(1), playerBId: winnerOf(2) };
}

/** Pool: 1–0 or 0–1. Semi/final best of 3: 2–0, 2–1, 1–2, 0–2. */
export function validateResult(stage: Stage, gamesA: number, gamesB: number): ValidationResult {
  if (!Number.isInteger(gamesA) || !Number.isInteger(gamesB) || gamesA < 0 || gamesB < 0) {
    return { ok: false, error: 'Games must be whole numbers, 0 or more.' };
  }
  if (stage === 'pool') {
    if (gamesA === 1 && gamesB === 0) return { ok: true, winner: 'A' };
    if (gamesA === 0 && gamesB === 1) return { ok: true, winner: 'B' };
    return { ok: false, error: 'A pool game is 1 frame. The score must be 1–0 or 0–1.' };
  }
  if (gamesA === 2 && gamesB <= 1) return { ok: true, winner: 'A' };
  if (gamesB === 2 && gamesA <= 1) return { ok: true, winner: 'B' };
  return { ok: false, error: 'Best of 3: the score must be 2–0, 2–1, 1–2 or 0–2.' };
}

/** The phase after this one, or null when finished. */
export function nextPhase(phase: Phase): Phase | null {
  const i = PHASES.indexOf(phase);
  return i >= 0 && i < PHASES.length - 1 ? PHASES[i + 1] : null;
}

/**
 * What stops the admin moving to the next phase.
 * setup→drawn: player count 12–16 (drawing happens in this step).
 * drawn→r1, r1→r2, r2→r3: none (unplayed games stay open as catch-up).
 * r3→semis: every pool match has an outcome; every pool winner decided (else needs-playoff).
 * semis→final: both semis have a winner. final→finished: final has a winner. finished: 'finished'.
 */
export function canAdvance(state: TournamentState): { next: Phase | null; blockers: Blocker[] } {
  const { phase } = state.settings;
  const next = nextPhase(phase);
  const blockers: Blocker[] = [];
  const unresolved = (stage: Stage) =>
    state.matches.filter((m) => m.stage === stage && m.winnerId === null);

  switch (phase) {
    case 'setup': {
      const count = state.players.length;
      if (count < MIN_PLAYERS || count > MAX_PLAYERS) blockers.push({ kind: 'player-count', count });
      break;
    }
    case 'drawn': {
      // Defensive: the draw should have stored pools and fixtures.
      const drawn =
        state.players.length > 0 &&
        state.players.every((p) => p.pool !== null) &&
        state.matches.some((m) => m.stage === 'pool');
      if (!drawn) blockers.push({ kind: 'not-drawn' });
      break;
    }
    case 'r1':
    case 'r2':
      break;
    case 'r3': {
      for (const m of state.matches) {
        if (m.stage === 'pool' && m.outcome === null) blockers.push({ kind: 'open-game', matchId: m.id });
      }
      if (blockers.length === 0) {
        for (const s of allStandings(state)) {
          if (s.winner.status === 'needs-playoff') {
            blockers.push({ kind: 'needs-playoff', pool: s.pool, playerIds: s.winner.playerIds });
          }
        }
      }
      break;
    }
    case 'semis':
      for (const m of unresolved('semi')) blockers.push({ kind: 'missing-result', matchId: m.id });
      break;
    case 'final':
      for (const m of unresolved('final')) blockers.push({ kind: 'missing-result', matchId: m.id });
      break;
    case 'finished':
      blockers.push({ kind: 'finished' });
      break;
  }
  return { next, blockers };
}

/** Current pool round for a phase: 0 before r1, 3 from r3 on. */
function publishedRound(phase: Phase): number {
  switch (phase) {
    case 'setup':
    case 'drawn':
      return 0;
    case 'r1':
      return 1;
    case 'r2':
      return 2;
    default:
      return 3;
  }
}

/** Matches players may see in this phase. Pool matches with round <= current round (all pool rounds from 'semis' on). Knockout matches as stored. Nothing before 'r1'. */
export function visibleMatches(phase: Phase, matches: Match[]): Match[] {
  const round = publishedRound(phase);
  if (round === 0) return [];
  return matches.filter((m) => m.stage !== 'pool' || (m.round ?? 0) <= round);
}

/** Players cannot change a locked result. Pool matches lock from 'semis'. Semis lock from 'final'. Everything locks at 'finished'. */
export function isLockedForPlayers(phase: Phase, match: Match): boolean {
  // A match players cannot see is also locked for them.
  if (visibleMatches(phase, [match]).length === 0) return true;
  const at = PHASES.indexOf(phase);
  switch (match.stage) {
    case 'pool':
      return at >= PHASES.indexOf('semis');
    case 'semi':
      return at >= PHASES.indexOf('final');
    case 'final':
      return at >= PHASES.indexOf('finished');
  }
}

/** Admin can change results only for the current stage's matches (pool during r1–r3, semis during semis, final during final). */
export function isLockedForAdmin(phase: Phase, match: Match): boolean {
  switch (match.stage) {
    case 'pool':
      return !(phase === 'r1' || phase === 'r2' || phase === 'r3');
    case 'semi':
      return phase !== 'semis';
    case 'final':
      return phase !== 'final';
  }
}

/** Name lookup helper for UI. */
export function playerName(players: Player[], id: string | null): string {
  if (id === null) return '';
  return players.find((p) => p.id === id)?.name ?? 'Unknown player';
}

/** Fewest wins in a row that count as a streak on the site. */
export const MIN_STREAK = 2;

/**
 * Each player's current run of played wins, in the order the matches were played.
 * A loss ends the run. Walkovers, voids and open matches do not count and do not end it.
 * Pass only the matches players may see. Players with no current wins are left out.
 */
export function winStreaks(matches: Match[]): Map<string, number> {
  const played = matches
    .filter((m) => m.outcome === 'played' && m.winnerId !== null)
    .sort((x, y) => (x.playedAt ?? x.updatedAt).getTime() - (y.playedAt ?? y.updatedAt).getTime());
  const streaks = new Map<string, number>();
  for (const m of played) {
    const loser = m.winnerId === m.playerAId ? m.playerBId : m.playerAId;
    streaks.set(m.winnerId!, (streaks.get(m.winnerId!) ?? 0) + 1);
    streaks.delete(loser);
  }
  return streaks;
}
