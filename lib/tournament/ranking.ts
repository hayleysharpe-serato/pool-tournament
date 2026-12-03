// Ranking helpers for pool standings. Pure functions.
import type { Match } from './types';

/** A match counts for wins and losses when it is played or a walkover and has a winner. */
export function counts(m: Match): boolean {
  return (m.outcome === 'played' || m.outcome === 'walkover') && m.winnerId !== null;
}

function involves(m: Match, ids: Set<string>): boolean {
  return ids.has(m.playerAId) && ids.has(m.playerBId);
}

/** Wins for each player in `ids`, counting only matches between players in `ids`. */
export function winsAmong(ids: string[], matches: Match[]): Map<string, number> {
  const set = new Set(ids);
  const wins = new Map<string, number>(ids.map((id) => [id, 0]));
  for (const m of matches) {
    if (!counts(m) || !involves(m, set)) continue;
    const w = m.winnerId as string;
    if (wins.has(w)) wins.set(w, (wins.get(w) ?? 0) + 1);
  }
  return wins;
}

/** Splits `ids` into groups by score, highest score first. Order inside a group follows `ids`. */
function groupByScore(ids: string[], score: Map<string, number>): string[][] {
  const values = Array.from(new Set(ids.map((id) => score.get(id) ?? 0))).sort((a, b) => b - a);
  return values.map((v) => ids.filter((id) => (score.get(id) ?? 0) === v));
}

/**
 * Ranks a group of players who are level so far, by head-to-head among them.
 * When head-to-head separates some players, each smaller level group is ranked again by its own head-to-head.
 * Players that head-to-head cannot separate share a rank.
 */
function rankByHeadToHead(ids: string[], matches: Match[], startRank: number, out: Map<string, number>): void {
  if (ids.length === 1) {
    out.set(ids[0], startRank);
    return;
  }
  const groups = groupByScore(ids, winsAmong(ids, matches));
  if (groups.length === 1) {
    for (const id of ids) out.set(id, startRank);
    return;
  }
  let rank = startRank;
  for (const g of groups) {
    rankByHeadToHead(g, matches, rank, out);
    rank += g.length;
  }
}

/** Rank for every player: wins first, then head-to-head among level players. */
export function rankPlayers(ids: string[], matches: Match[]): Map<string, number> {
  const out = new Map<string, number>();
  let rank = 1;
  for (const g of groupByScore(ids, winsAmong(ids, matches))) {
    rankByHeadToHead(g, matches, rank, out);
    rank += g.length;
  }
  return out;
}
