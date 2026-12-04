// Data access. Server-only. Uses PGlite when DATABASE_URL is not set, Neon when it is.
// CONTRACT: the signatures are fixed. The DATA session implements the bodies.
import 'server-only';
import { asc, desc, eq, sql } from 'drizzle-orm';
import type {
  Fixture,
  Match,
  Phase,
  Player,
  PoolId,
  ResultLogEntry,
  ResultSnapshot,
  Round,
  RoundDates,
  TournamentState,
} from '@/lib/tournament/types';
import { getDb, type Db } from './db';
import { matches, players, resultLog, tiebreaks, tournament } from './schema';

const TOURNAMENT_ID = 1;

type PlayerRow = typeof players.$inferSelect;
type MatchRow = typeof matches.$inferSelect;
type TournamentRow = typeof tournament.$inferSelect;

function toPlayer(row: PlayerRow): Player {
  return { id: row.id, name: row.name, pool: row.pool ?? null, hasPin: row.pinHash !== null };
}

function toMatch(row: MatchRow): Match {
  return {
    id: row.id,
    stage: row.stage,
    pool: row.pool ?? null,
    round: (row.round as Round | null) ?? null,
    slot: row.slot ?? null,
    playerAId: row.playerA,
    playerBId: row.playerB,
    gamesA: row.gamesA ?? null,
    gamesB: row.gamesB ?? null,
    winnerId: row.winnerId ?? null,
    outcome: row.outcome ?? null,
    playedAt: row.playedAt ?? null,
    updatedAt: row.updatedAt,
  };
}

function toFixtureRow(f: Fixture): typeof matches.$inferInsert {
  return {
    stage: f.stage,
    pool: f.pool,
    round: f.round,
    slot: f.slot,
    playerA: f.playerAId,
    playerB: f.playerBId,
  };
}

async function ensureTournament(db: Db): Promise<TournamentRow> {
  await db.insert(tournament).values({ id: TOURNAMENT_ID }).onConflictDoNothing();
  const [row] = await db.select().from(tournament).where(eq(tournament.id, TOURNAMENT_ID));
  return row;
}

/** Everything the pages and actions need, in one read. Creates the single tournament row on first call. */
export async function getState(): Promise<TournamentState> {
  const db = await getDb();
  const t = await ensureTournament(db);
  const [playerRows, matchRows, tiebreakRows] = await Promise.all([
    db.select().from(players).orderBy(asc(players.createdAt), asc(players.id)),
    db
      .select()
      .from(matches)
      .orderBy(
        sql`case ${matches.stage} when 'pool' then 0 when 'semi' then 1 else 2 end`,
        asc(matches.round),
        asc(matches.pool),
        asc(matches.slot),
        asc(matches.seq),
      ),
    db.select().from(tiebreaks).orderBy(asc(tiebreaks.pool)),
  ]);
  return {
    settings: {
      name: t.name,
      phase: t.phase,
      dates: { r1: t.r1Date, r2: t.r2Date, r3: t.r3Date, semis: t.semisDate, final: t.finalDate },
      rules: t.rules,
    },
    players: playerRows.map(toPlayer),
    matches: matchRows.map(toMatch),
    tiebreaks: tiebreakRows.map((r) => ({ pool: r.pool, winnerId: r.winnerId })),
  };
}

export async function addPlayer(name: string): Promise<Player> {
  const db = await getDb();
  const [row] = await db.insert(players).values({ name }).returning();
  return toPlayer(row);
}

export async function removePlayer(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(players).where(eq(players.id, id));
}

export async function updateSettings(patch: {
  name?: string;
  dates?: Partial<RoundDates>;
  rules?: string;
}): Promise<void> {
  const db = await getDb();
  await ensureTournament(db);
  const set: Partial<typeof tournament.$inferInsert> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.rules !== undefined) set.rules = patch.rules;
  const d = patch.dates ?? {};
  if (d.r1 !== undefined) set.r1Date = d.r1;
  if (d.r2 !== undefined) set.r2Date = d.r2;
  if (d.r3 !== undefined) set.r3Date = d.r3;
  if (d.semis !== undefined) set.semisDate = d.semis;
  if (d.final !== undefined) set.finalDate = d.final;
  if (Object.keys(set).length === 0) return;
  await db.update(tournament).set(set).where(eq(tournament.id, TOURNAMENT_ID));
}

export async function setPhase(phase: Phase): Promise<void> {
  const db = await getDb();
  await ensureTournament(db);
  await db.update(tournament).set({ phase }).where(eq(tournament.id, TOURNAMENT_ID));
}

/** In one transaction: set every player's pool, delete all matches and tiebreaks, insert the pool fixtures. */
export async function saveDraw(pools: Record<PoolId, string[]>, fixtures: Fixture[]): Promise<void> {
  const db = await getDb();
  await db.transaction(async (tx) => {
    // result_log rows go with their matches (ON DELETE CASCADE).
    await tx.delete(matches);
    await tx.delete(tiebreaks);
    await tx.update(players).set({ pool: null });
    for (const [pool, ids] of Object.entries(pools) as [PoolId, string[]][]) {
      for (const id of ids) {
        await tx.update(players).set({ pool }).where(eq(players.id, id));
      }
    }
    if (fixtures.length > 0) {
      await tx.insert(matches).values(fixtures.map(toFixtureRow));
    }
  });
}

/** Insert knockout fixtures (semis or final). */
export async function insertMatches(fixtures: Fixture[]): Promise<Match[]> {
  if (fixtures.length === 0) return [];
  const db = await getDb();
  const rows = await db.insert(matches).values(fixtures.map(toFixtureRow)).returning();
  return rows.map(toMatch);
}

/** Set a result and append a result_log row with the before and after values, in one transaction. Sets playedAt when outcome is not null. */
export async function setResult(
  matchId: string,
  result: ResultSnapshot,
  by: 'player' | 'admin',
  byPlayerId: string | null = null,
): Promise<void> {
  const db = await getDb();
  await db.transaction(async (tx) => {
    const [current] = await tx.select().from(matches).where(eq(matches.id, matchId)).for('update');
    if (!current) throw new Error(`Match ${matchId} not found`);
    const before: ResultSnapshot = {
      gamesA: current.gamesA,
      gamesB: current.gamesB,
      winnerId: current.winnerId,
      outcome: current.outcome,
    };
    const after: ResultSnapshot = {
      gamesA: result.gamesA,
      gamesB: result.gamesB,
      winnerId: result.winnerId,
      outcome: result.outcome,
    };
    const now = new Date();
    await tx
      .update(matches)
      .set({ ...after, playedAt: after.outcome === null ? null : now, updatedAt: now })
      .where(eq(matches.id, matchId));
    await tx.insert(resultLog).values({ matchId, before, after, by, byPlayerId, changedAt: now });
  });
}

export async function setTiebreak(pool: PoolId, winnerId: string): Promise<void> {
  const db = await getDb();
  await db
    .insert(tiebreaks)
    .values({ pool, winnerId })
    .onConflictDoUpdate({ target: tiebreaks.pool, set: { winnerId } });
}

/** Newest first. */
export async function getResultLog(): Promise<ResultLogEntry[]> {
  const db = await getDb();
  const rows = await db.select().from(resultLog).orderBy(desc(resultLog.changedAt), desc(resultLog.seq));
  return rows.map((r) => ({
    id: r.id,
    matchId: r.matchId,
    before: r.before,
    after: r.after,
    by: r.by,
    byPlayerId: r.byPlayerId ?? null,
    changedAt: r.changedAt,
  }));
}

/** Delete all players, matches, tiebreaks and log rows. Phase back to 'setup'. Keeps name and dates. */
export async function resetTournament(): Promise<void> {
  const db = await getDb();
  await ensureTournament(db);
  await db.transaction(async (tx) => {
    await tx.delete(resultLog);
    await tx.delete(matches);
    await tx.delete(tiebreaks);
    await tx.delete(players);
    await tx.update(tournament).set({ phase: 'setup' }).where(eq(tournament.id, TOURNAMENT_ID));
  });
}

// ---- Player sign-in ----

export interface PlayerCredentials {
  id: string;
  name: string;
  pinHash: string | null;
  pinFailures: number;
  pinLockedUntil: Date | null;
  sessionVersion: number;
}

/** Finds a player by name, ignoring case and extra spaces. null when there is no such player. */
export async function getPlayerCredentials(name: string): Promise<PlayerCredentials | null> {
  const db = await getDb();
  const clean = name.trim().replace(/\s+/g, ' ').toLowerCase();
  const [row] = await db.select().from(players).where(sql`lower(${players.name}) = ${clean}`);
  return row ? credentials(row) : null;
}

/** For checking a session cookie. null when the player no longer exists. */
export async function getPlayerById(id: string): Promise<PlayerCredentials | null> {
  const db = await getDb();
  const [row] = await db.select().from(players).where(eq(players.id, id));
  return row ? credentials(row) : null;
}

function credentials(row: PlayerRow): PlayerCredentials {
  return {
    id: row.id,
    name: row.name,
    pinHash: row.pinHash ?? null,
    pinFailures: row.pinFailures,
    pinLockedUntil: row.pinLockedUntil ?? null,
    sessionVersion: row.sessionVersion,
  };
}

/** Stores a new PIN hash, clears failures and the lock, and signs the player out on every device. */
export async function setPlayerPin(id: string, pinHash: string): Promise<void> {
  const db = await getDb();
  await db
    .update(players)
    .set({ pinHash, pinFailures: 0, pinLockedUntil: null, sessionVersion: sql`${players.sessionVersion} + 1` })
    .where(eq(players.id, id));
}

/** Counts a wrong PIN. lockUntil locks sign-in until that time and restarts the count. */
export async function recordPinFailure(id: string, lockUntil: Date | null): Promise<void> {
  const db = await getDb();
  await db
    .update(players)
    .set(
      lockUntil
        ? { pinFailures: 0, pinLockedUntil: lockUntil }
        : { pinFailures: sql`${players.pinFailures} + 1` },
    )
    .where(eq(players.id, id));
}

export async function recordPinSuccess(id: string): Promise<void> {
  const db = await getDb();
  await db.update(players).set({ pinFailures: 0, pinLockedUntil: null }).where(eq(players.id, id));
}
