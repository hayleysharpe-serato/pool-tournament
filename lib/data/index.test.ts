import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Fixture, PoolId } from '@/lib/tournament/types';
import { createPgliteDb, setDbForTests, type Db } from './db';
import { resultLog } from './schema';
import {
  addPlayer,
  getResultLog,
  getState,
  insertMatches,
  removePlayer,
  resetTournament,
  saveDraw,
  setPhase,
  setResult,
  setTiebreak,
  updateSettings,
} from './index';

let db: Db;

beforeEach(async () => {
  db = await createPgliteDb(); // in memory, fresh per test
  setDbForTests(db);
});

afterAll(() => setDbForTests(undefined));

async function addPlayers(n: number) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await addPlayer(`P${i + 1}`));
  return out;
}

function poolFixtures(pools: Record<PoolId, string[]>): Fixture[] {
  const fixtures: Fixture[] = [];
  for (const [pool, ids] of Object.entries(pools) as [PoolId, string[]][]) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        fixtures.push({ stage: 'pool', pool, round: 1, slot: null, playerAId: ids[i], playerBId: ids[j] });
      }
    }
  }
  return fixtures;
}

async function drawFour() {
  const ps = await addPlayers(13);
  const ids = ps.map((p) => p.id);
  const pools: Record<PoolId, string[]> = {
    A: ids.slice(0, 4),
    B: ids.slice(4, 7),
    C: ids.slice(7, 10),
    D: ids.slice(10, 13),
  };
  await saveDraw(pools, poolFixtures(pools));
  return { ids, pools };
}

describe('getState', () => {
  it('creates the tournament row with defaults on first call', async () => {
    const s = await getState();
    expect(s.settings).toEqual({
      name: 'Cue Point',
      phase: 'setup',
      dates: { r1: null, r2: null, r3: null, semis: null, final: null },
      rules: '',
    });
    expect(s.players).toEqual([]);
    expect(s.matches).toEqual([]);
    expect(s.tiebreaks).toEqual([]);
    await getState(); // second call does not fail
  });
});

describe('players', () => {
  it('adds and removes players, in insert order', async () => {
    const a = await addPlayer('Alice');
    const b = await addPlayer('Bob');
    expect(a).toEqual({ id: expect.any(String), name: 'Alice', pool: null, hasPin: false });
    expect((await getState()).players.map((p) => p.name)).toEqual(['Alice', 'Bob']);
    await removePlayer(a.id);
    expect((await getState()).players).toEqual([b]);
  });
});

describe('settings and phase', () => {
  it('patches name and only the given dates', async () => {
    await updateSettings({ name: 'Xmas Cup', dates: { r1: '2026-12-08', final: '2027-01-19' } });
    await updateSettings({ dates: { r2: '2026-12-15' } });
    const s = await getState();
    expect(s.settings.name).toBe('Xmas Cup');
    expect(s.settings.dates).toEqual({ r1: '2026-12-08', r2: '2026-12-15', r3: null, semis: null, final: '2027-01-19' });
    await updateSettings({ dates: { r1: null } });
    expect((await getState()).settings.dates.r1).toBeNull();
  });

  it('sets the phase', async () => {
    await setPhase('r2');
    expect((await getState()).settings.phase).toBe('r2');
  });
});

describe('saveDraw', () => {
  it('sets pools and inserts pool fixtures', async () => {
    const { ids, pools } = await drawFour();
    const s = await getState();
    for (const p of s.players) {
      const pool = (Object.keys(pools) as PoolId[]).find((k) => pools[k].includes(p.id));
      expect(p.pool).toBe(pool);
    }
    expect(s.matches).toHaveLength(6 + 3 + 3 + 3);
    const m = s.matches[0];
    expect(m).toMatchObject({
      stage: 'pool',
      pool: 'A',
      round: 1,
      slot: null,
      playerAId: ids[0],
      playerBId: ids[1],
      gamesA: null,
      gamesB: null,
      winnerId: null,
      outcome: null,
      playedAt: null,
    });
    expect(m.updatedAt).toBeInstanceOf(Date);
  });

  it('replaces an earlier draw: old matches, tiebreaks and log rows go', async () => {
    const { ids } = await drawFour();
    const first = await getState();
    await setResult(first.matches[0].id, { gamesA: 1, gamesB: 0, winnerId: ids[0], outcome: 'played' }, 'player');
    await setTiebreak('A', ids[0]);

    const pools: Record<PoolId, string[]> = {
      A: [ids[12], ids[11], ids[10]],
      B: ids.slice(0, 4),
      C: ids.slice(4, 7),
      D: ids.slice(7, 10),
    };
    await saveDraw(pools, poolFixtures(pools));

    const s = await getState();
    expect(s.tiebreaks).toEqual([]);
    expect(await getResultLog()).toEqual([]);
    expect(s.matches.map((m) => m.id)).not.toContain(first.matches[0].id);
    expect(s.matches.every((m) => m.outcome === null)).toBe(true);
    expect(s.players.find((p) => p.id === ids[12])!.pool).toBe('A');
    expect(s.players.find((p) => p.id === ids[0])!.pool).toBe('B');
  });

  it('clears the pool of a player left out of the new draw', async () => {
    const { ids } = await drawFour();
    const pools: Record<PoolId, string[]> = {
      A: ids.slice(0, 3),
      B: ids.slice(3, 6),
      C: ids.slice(6, 9),
      D: ids.slice(9, 12),
    };
    await saveDraw(pools, []);
    const s = await getState();
    expect(s.players.find((p) => p.id === ids[12])!.pool).toBeNull();
    expect(s.matches).toEqual([]);
  });

  it('rolls back everything when an insert fails', async () => {
    const { ids } = await drawFour();
    const before = await getState();
    const bad: Fixture[] = [{ stage: 'pool', pool: 'A', round: 1, slot: null, playerAId: ids[0], playerBId: '00000000-0000-0000-0000-000000000000' }];
    await expect(saveDraw({ A: [ids[0]], B: [], C: [], D: [] }, bad)).rejects.toThrow();
    expect(await getState()).toEqual(before);
  });
});

describe('insertMatches', () => {
  it('inserts knockout fixtures and returns them', async () => {
    const { ids } = await drawFour();
    const semis = await insertMatches([
      { stage: 'semi', pool: null, round: null, slot: 1, playerAId: ids[0], playerBId: ids[10] },
      { stage: 'semi', pool: null, round: null, slot: 2, playerAId: ids[4], playerBId: ids[7] },
    ]);
    expect(semis).toHaveLength(2);
    expect(semis[0]).toMatchObject({ stage: 'semi', slot: 1, pool: null, round: null, outcome: null });
    const s = await getState();
    expect(s.matches.slice(-2).map((m) => m.id)).toEqual(semis.map((m) => m.id));
    expect(await insertMatches([])).toEqual([]);
  });
});

describe('setResult', () => {
  it('sets the result, sets playedAt and writes the log', async () => {
    const { ids } = await drawFour();
    const match = (await getState()).matches[0];
    await setResult(match.id, { gamesA: 1, gamesB: 0, winnerId: ids[0], outcome: 'played' }, 'player');

    const updated = (await getState()).matches.find((m) => m.id === match.id)!;
    expect(updated).toMatchObject({ gamesA: 1, gamesB: 0, winnerId: ids[0], outcome: 'played' });
    expect(updated.playedAt).toBeInstanceOf(Date);
    expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(match.updatedAt.getTime());

    const log = await getResultLog();
    expect(log).toEqual([
      {
        id: expect.any(String),
        matchId: match.id,
        before: { gamesA: null, gamesB: null, winnerId: null, outcome: null },
        after: { gamesA: 1, gamesB: 0, winnerId: ids[0], outcome: 'played' },
        by: 'player',
        byPlayerId: null,
        changedAt: expect.any(Date),
      },
    ]);
  });

  it('logs edits newest first and clears playedAt when the result is removed', async () => {
    const { ids } = await drawFour();
    const match = (await getState()).matches[0];
    await setResult(match.id, { gamesA: 1, gamesB: 0, winnerId: ids[0], outcome: 'played' }, 'player');
    await setResult(match.id, { gamesA: null, gamesB: null, winnerId: ids[1], outcome: 'walkover' }, 'admin');
    await setResult(match.id, { gamesA: null, gamesB: null, winnerId: null, outcome: null }, 'admin');

    const updated = (await getState()).matches.find((m) => m.id === match.id)!;
    expect(updated.outcome).toBeNull();
    expect(updated.playedAt).toBeNull();

    const log = await getResultLog();
    expect(log.map((e) => e.after.outcome)).toEqual([null, 'walkover', 'played']);
    expect(log[0].before).toEqual({ gamesA: null, gamesB: null, winnerId: ids[1], outcome: 'walkover' });
    expect(log[1].by).toBe('admin');
  });

  it('writes no log row when the match update fails (one transaction)', async () => {
    const { ids } = await drawFour();
    const match = (await getState()).matches[0];
    // winnerId that is not a player breaks the foreign key on the update.
    await expect(
      setResult(match.id, { gamesA: 1, gamesB: 0, winnerId: '00000000-0000-0000-0000-000000000000', outcome: 'played' }, 'player'),
    ).rejects.toThrow();
    expect(await db.select().from(resultLog)).toEqual([]);
    expect((await getState()).matches[0].outcome).toBeNull();
    expect(ids).toHaveLength(13);
  });

  it('throws for an unknown match', async () => {
    await expect(
      setResult('00000000-0000-0000-0000-000000000000', { gamesA: null, gamesB: null, winnerId: null, outcome: 'void' }, 'admin'),
    ).rejects.toThrow(/not found/);
  });
});

describe('setTiebreak', () => {
  it('inserts, then replaces the winner for the same pool', async () => {
    const { ids } = await drawFour();
    await setTiebreak('B', ids[4]);
    await setTiebreak('B', ids[5]);
    await setTiebreak('A', ids[0]);
    expect((await getState()).tiebreaks).toEqual([
      { pool: 'A', winnerId: ids[0] },
      { pool: 'B', winnerId: ids[5] },
    ]);
  });
});

describe('resetTournament', () => {
  it('deletes all data, sets phase to setup and keeps name and dates', async () => {
    await updateSettings({ name: 'Xmas Cup', dates: { r1: '2026-12-08' } });
    const { ids } = await drawFour();
    const match = (await getState()).matches[0];
    await setResult(match.id, { gamesA: 1, gamesB: 0, winnerId: ids[0], outcome: 'played' }, 'player');
    await setTiebreak('A', ids[0]);
    await insertMatches([{ stage: 'final', pool: null, round: null, slot: 1, playerAId: ids[0], playerBId: ids[4] }]);
    await setPhase('final');

    await resetTournament();

    const s = await getState();
    expect(s.settings.phase).toBe('setup');
    expect(s.settings.name).toBe('Xmas Cup');
    expect(s.settings.dates.r1).toBe('2026-12-08');
    expect(s.players).toEqual([]);
    expect(s.matches).toEqual([]);
    expect(s.tiebreaks).toEqual([]);
    expect(await getResultLog()).toEqual([]);
  });
});
