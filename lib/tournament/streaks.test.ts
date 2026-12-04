import { describe, expect, it } from 'vitest';
import { winStreaks } from './index';
import type { Match } from './types';
import { pm } from './test-helpers';

/** A match played on the given December day. */
const on = (day: number, m: Match): Match => ({ ...m, playedAt: m.outcome === null ? null : new Date(2026, 11, day) });

describe('winStreaks', () => {
  it('counts wins in a row, in the order played', () => {
    const s = winStreaks([
      on(3, pm('a', 'c', 'a')),
      on(1, pm('a', 'b', 'a')),
      on(5, pm('a', 'd', 'a')),
      on(4, pm('b', 'c', 'b')),
    ]);
    expect(Object.fromEntries(s)).toEqual({ a: 3, b: 1 });
  });

  it('uses the play date, not the list order', () => {
    // a beat b on day 2, after losing to c on day 1: a has 1 win in a row.
    const s = winStreaks([on(2, pm('a', 'b', 'a')), on(1, pm('a', 'c', 'c'))]);
    expect(Object.fromEntries(s)).toEqual({ a: 1, c: 1 });
  });

  it('ends the run on a loss', () => {
    const s = winStreaks([on(1, pm('a', 'b', 'a')), on(2, pm('a', 'c', 'a')), on(3, pm('a', 'd', 'd'))]);
    expect(Object.fromEntries(s)).toEqual({ d: 1 });
  });

  it('skips walkovers, voids and open matches without ending the run', () => {
    const s = winStreaks([
      on(1, pm('a', 'b', 'a')),
      on(2, { ...pm('a', 'c', 'a'), outcome: 'walkover', gamesA: null, gamesB: null }),
      on(3, pm('a', 'd', 'void')),
      pm('a', 'e', null),
      on(4, pm('a', 'f', 'a')),
    ]);
    expect(Object.fromEntries(s)).toEqual({ a: 2 });
  });

  it('carries on across stages', () => {
    const s = winStreaks([
      on(1, pm('a', 'b', 'a')),
      on(9, pm('a', 'c', 'a', { stage: 'semi', pool: null, round: null, slot: 1 })),
    ]);
    expect(s.get('a')).toBe(2);
  });
});
