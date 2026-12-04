// End-to-end test of a full tournament through the server actions, on an in-memory PGlite.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let admin = true;
vi.mock('@/lib/auth', () => ({
  isAdmin: async () => admin,
  loginAdmin: async () => admin,
  logoutAdmin: async () => {},
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));

/** The signed-in player for submitResult. Sign-in itself is tested with the real PIN code below. */
let me: { id: string; name: string } | null = null;
const sessions: string[] = [];
vi.mock('@/lib/player-auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/player-auth')>()),
  getSignedInPlayer: async () => me,
  startPlayerSession: async (id: string) => {
    sessions.push(id);
  },
  endPlayerSession: async () => {},
}));
const asPlayer = (id: string) => {
  me = { id, name: '' };
};

import { createPgliteDb, setDbForTests } from '@/lib/data/db';
import { getResultLog, getState } from '@/lib/data';
import type { Match, PoolId, TournamentState } from '@/lib/tournament/types';
import * as actions from './actions';

function expectOk(r: { ok: boolean; error?: string }) {
  expect(r.ok, JSON.stringify(r)).toBe(true);
}
function expectError(r: { ok: boolean; error?: string }, text: string) {
  expect(r.ok).toBe(false);
  expect((r as { error: string }).error).toContain(text);
}

const poolOf = (s: TournamentState, pool: PoolId) => s.players.filter((p) => p.pool === pool).map((p) => p.id);

/**
 * Planned results:
 * Pool A (4 players a0–a3): a0 > a1, a1 > a2, a2 > a0 (circular), all beat a3 → 3-way tie, needs a play-off.
 * Pools B–D (3 players): the first listed player wins every game, so they win the pool.
 * Pool C: one game is a walkover. Pool D: the game between the 2nd and 3rd player is void.
 */
function plannedWinner(s: TournamentState, m: Match): string {
  const ids = poolOf(s, m.pool!);
  const [ia, ib] = [ids.indexOf(m.playerAId), ids.indexOf(m.playerBId)];
  if (m.pool === 'A') {
    if (ia === 3) return m.playerBId;
    if (ib === 3) return m.playerAId;
    const beats = (x: number, y: number) => (x + 1) % 3 === y; // 0>1, 1>2, 2>0
    return beats(ia, ib) ? m.playerAId : m.playerBId;
  }
  return ia < ib ? m.playerAId : m.playerBId;
}

async function playPool(s: TournamentState, m: Match) {
  if (m.pool === 'D' && poolOf(s, 'D').indexOf(m.playerAId) > 0 && poolOf(s, 'D').indexOf(m.playerBId) > 0) {
    return actions.adminSetResult({ matchId: m.id, outcome: 'void' });
  }
  const winner = plannedWinner(s, m);
  if (m.pool === 'C' && m.round === 1) {
    return actions.adminSetResult({ matchId: m.id, outcome: 'walkover', winnerId: winner });
  }
  asPlayer(m.playerBId);
  return actions.submitResult({
    matchId: m.id,
    gamesA: winner === m.playerAId ? 1 : 0,
    gamesB: winner === m.playerAId ? 0 : 1,
  });
}

beforeAll(async () => setDbForTests(await createPgliteDb()));
afterAll(() => setDbForTests(undefined));

describe('full tournament through the server actions', () => {
  let lateGame: Match;

  it('refuses admin actions without the admin cookie', async () => {
    admin = false;
    expectError(await actions.addPlayer('Nobody'), 'Sign in as admin');
    admin = true;
  });

  it('adds 13 players, refuses a duplicate, and draws', async () => {
    for (const n of 'Alex Bea Cam Dani Eli Fran Gus Hana Ivo Jo Kit Lou Max'.split(' ')) {
      expectOk(await actions.addPlayer(n));
    }
    expectError(await actions.addPlayer('  alex '), 'already in the list');
    expectError(await actions.advancePhase(), 'Make the draw first');
    expectOk(await actions.drawTournament());
    const s = await getState();
    expect(s.settings.phase).toBe('drawn');
    expect(['A', 'B', 'C', 'D'].map((p) => poolOf(s, p as PoolId).length)).toEqual([4, 3, 3, 3]);
    expect(s.matches.filter((m) => m.stage === 'pool')).toHaveLength(15);
  });

  it('removing a player after the draw removes the draw', async () => {
    const s = await getState();
    expectOk(await actions.removePlayer(s.players.find((p) => p.name === 'Max')!.id));
    const after = await getState();
    expect(after.settings.phase).toBe('setup');
    expect(after.matches).toHaveLength(0);
    expectOk(await actions.addPlayer('Max'));
    expectOk(await actions.drawTournament());
  });

  it('publishes Round 1; players cannot enter results for hidden rounds', async () => {
    expectOk(await actions.advancePhase());
    const s = await getState();
    expect(s.settings.phase).toBe('r1');
    const r2 = s.matches.find((m) => m.round === 2)!;
    asPlayer(r2.playerAId);
    expectError(await actions.submitResult({ matchId: r2.id, gamesA: 1, gamesB: 0 }), 'locked');
    expectError(await actions.submitResult({ matchId: 'not-a-uuid', gamesA: 1, gamesB: 0 }), 'does not exist');
    const r1 = s.matches.find((m) => m.round === 1)!;
    asPlayer(r1.playerAId);
    expectError(await actions.submitResult({ matchId: r1.id, gamesA: 2, gamesB: 0 }), '1–0 or 0–1');
    const outsider = s.players.find((p) => p.id !== r1.playerAId && p.id !== r1.playerBId)!;
    asPlayer(outsider.id);
    expectError(await actions.submitResult({ matchId: r1.id, gamesA: 1, gamesB: 0 }), 'your own matches');
    me = null;
    expectError(await actions.submitResult({ matchId: r1.id, gamesA: 1, gamesB: 0 }), 'Sign in first');
  });

  it('plays R1 except one late game, then R2 and R3', async () => {
    let s = await getState();
    lateGame = s.matches.find((m) => m.round === 1 && m.pool === 'B')!;
    for (const m of s.matches.filter((x) => x.round === 1 && x.id !== lateGame.id)) expectOk(await playPool(s, m));
    expectOk(await actions.advancePhase()); // r2: the late game stays open
    s = await getState();
    for (const m of s.matches.filter((x) => x.round === 2)) expectOk(await playPool(s, m));
    expectOk(await actions.advancePhase()); // r3
    s = await getState();
    for (const m of s.matches.filter((x) => x.round === 3)) expectOk(await playPool(s, m));
  });

  it('blocks the semis while a game is open, then while a pool is tied', async () => {
    expectError(await actions.advancePhase(), 'has no result');
    const s = await getState();
    expectOk(await playPool(s, s.matches.find((m) => m.id === lateGame.id)!)); // catch-up game in R3
    expectError(await actions.advancePhase(), 'Pool A is tied');
    const preview = await actions.previewNextPhase();
    expect(preview.ok && preview.blockers.map((b) => b.kind)).toEqual(['needs-playoff']);
  });

  it('takes a play-off winner and publishes the semis A v D, B v C', async () => {
    let s = await getState();
    const [a0, , , a3] = poolOf(s, 'A');
    expectError(await actions.setTiebreak({ pool: 'A', winnerId: a3 }), 'tied players');
    expectOk(await actions.setTiebreak({ pool: 'A', winnerId: a0 }));
    const preview = await actions.previewNextPhase();
    expect(preview.ok && preview.fixtures).toHaveLength(2);
    expectOk(await actions.advancePhase());
    s = await getState();
    expect(s.settings.phase).toBe('semis');
    const semis = s.matches.filter((m) => m.stage === 'semi').sort((x, y) => x.slot! - y.slot!);
    expect([semis[0].playerAId, semis[0].playerBId]).toEqual([a0, poolOf(s, 'D')[0]]);
    expect([semis[1].playerAId, semis[1].playerBId]).toEqual([poolOf(s, 'B')[0], poolOf(s, 'C')[0]]);
    // Pool results are now locked.
    const pool = s.matches.find((m) => m.stage === 'pool')!;
    asPlayer(pool.playerAId);
    expectError(await actions.submitResult({ matchId: pool.id, gamesA: 1, gamesB: 0 }), 'locked');
    expectError(await actions.adminClearResult(pool.id), 'closed');
    expectError(await actions.advancePhase(), 'has no result');
  });

  it('plays the semis and the final and finishes', async () => {
    let s = await getState();
    const semis = s.matches.filter((m) => m.stage === 'semi').sort((x, y) => x.slot! - y.slot!);
    asPlayer(semis[0].playerAId);
    expectError(await actions.submitResult({ matchId: semis[0].id, gamesA: 1, gamesB: 0 }), 'Best of 3');
    expectOk(await actions.submitResult({ matchId: semis[0].id, gamesA: 2, gamesB: 1 }));
    expectOk(await actions.adminSetResult({ matchId: semis[1].id, outcome: 'walkover', winnerId: semis[1].playerBId }));
    expectError(await actions.adminSetResult({ matchId: semis[1].id, outcome: 'void' }), 'needs a winner');
    expectOk(await actions.advancePhase());
    expectError(await actions.advancePhase(), 'has no result'); // the final has no result yet
    s = await getState();
    const final = s.matches.find((m) => m.stage === 'final')!;
    expect([final.playerAId, final.playerBId]).toEqual([semis[0].playerAId, semis[1].playerBId]);
    asPlayer(final.playerBId);
    expectOk(await actions.submitResult({ matchId: final.id, gamesA: 0, gamesB: 2 }));
    expectOk(await actions.advancePhase());
    s = await getState();
    expect(s.settings.phase).toBe('finished');
    expect(s.matches.find((m) => m.stage === 'final')!.winnerId).toBe(semis[1].playerBId);
    expectError(await actions.submitResult({ matchId: final.id, gamesA: 2, gamesB: 0 }), 'locked');
    expectError(await actions.advancePhase(), 'finished');
  });

  it('logged every change and resets only with RESET typed', async () => {
    const log = await getResultLog();
    expect(log.length).toBeGreaterThanOrEqual(18);
    // Player entries record who made them; admin entries do not.
    expect(log.filter((e) => e.by === 'player').every((e) => e.byPlayerId !== null)).toBe(true);
    expect(log.filter((e) => e.by === 'admin').every((e) => e.byPlayerId === null)).toBe(true);
    expectError(await actions.resetTournament('reset'), 'Type RESET');
    expectOk(await actions.resetTournament('RESET'));
    const s = await getState();
    expect(s.settings.phase).toBe('setup');
    expect(s.players).toHaveLength(0);
  });
});

describe('player sign-in with PINs', () => {
  let pin = '';

  it('creates a 6-digit PIN when a player is added', async () => {
    const r = await actions.addPlayer('Nina');
    expect(r.ok).toBe(true);
    pin = r.ok ? r.pin : '';
    expect(pin).toMatch(/^\d{6}$/);
    expect((await getState()).players.find((p) => p.name === 'Nina')!.hasPin).toBe(true);
  });

  it('signs in with the right name and PIN, ignoring case and spaces in the name', async () => {
    sessions.length = 0;
    expectOk(await actions.playerLogin({ name: '  nina ', pin }));
    expect(sessions).toHaveLength(1);
  });

  it('refuses a wrong PIN, an unknown name and a non-numeric PIN with the same message', async () => {
    const wrong = pin === '000000' ? '111111' : '000000';
    expectError(await actions.playerLogin({ name: 'Nina', pin: wrong }), 'do not match');
    expectError(await actions.playerLogin({ name: 'Nobody', pin }), 'do not match');
    expectError(await actions.playerLogin({ name: 'Nina', pin: 'abc' }), 'do not match');
  });

  it('locks the player after 5 wrong PINs, even for the right PIN', async () => {
    const wrong = pin === '000000' ? '111111' : '000000';
    expectOk(await actions.playerLogin({ name: 'Nina', pin })); // clears earlier failures
    for (let i = 0; i < 4; i++) expectError(await actions.playerLogin({ name: 'Nina', pin: wrong }), 'do not match');
    expectError(await actions.playerLogin({ name: 'Nina', pin: wrong }), 'Too many wrong PINs');
    expectError(await actions.playerLogin({ name: 'Nina', pin }), 'Too many wrong PINs');
  });

  it('a new PIN replaces the old one and clears the lock', async () => {
    const nina = (await getState()).players.find((p) => p.name === 'Nina')!;
    admin = false;
    expectError(await actions.newPlayerPin(nina.id), 'Sign in as admin');
    admin = true;
    const r = await actions.newPlayerPin(nina.id);
    const fresh = r.ok ? r.pin : '';
    expect(fresh).toMatch(/^\d{6}$/);
    if (fresh !== pin) expectError(await actions.playerLogin({ name: 'Nina', pin }), 'do not match');
    expectOk(await actions.playerLogin({ name: 'Nina', pin: fresh }));
  });
});
