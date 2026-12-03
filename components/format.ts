// Display helpers. Pure: no Next.js or database imports, safe in server and client components.
import { playerName } from '@/lib/tournament';
import type { Match, Phase, Player, RoundDates, Stage } from '@/lib/tournament/types';

/** All dates and times show in this time zone, whatever the server's zone is. */
export const TIME_ZONE = 'Pacific/Auckland';
const LOCALE = 'en-NZ';

export const PHASE_LABEL: Record<Phase, string> = {
  setup: 'Setting up',
  drawn: 'Draw done, not published',
  r1: 'Round 1',
  r2: 'Round 2',
  r3: 'Round 3',
  semis: 'Semi-finals',
  final: 'Final',
  finished: 'Finished',
};

/** The current pool round, or null outside r1–r3. */
export function currentRound(phase: Phase): 1 | 2 | 3 | null {
  if (phase === 'r1') return 1;
  if (phase === 'r2') return 2;
  if (phase === 'r3') return 3;
  return null;
}

export function isPublished(phase: Phase): boolean {
  return phase !== 'setup' && phase !== 'drawn';
}

/** The target date that belongs to a phase, if any. */
export function phaseDate(phase: Phase, dates: RoundDates): string | null {
  switch (phase) {
    case 'r1':
    case 'r2':
    case 'r3':
    case 'semis':
    case 'final':
      return dates[phase];
    default:
      return null;
  }
}

export function matchDate(match: Match, dates: RoundDates): string | null {
  if (match.stage === 'semi') return dates.semis;
  if (match.stage === 'final') return dates.final;
  if (match.round === 1) return dates.r1;
  if (match.round === 2) return dates.r2;
  if (match.round === 3) return dates.r3;
  return null;
}

/** "Mon 22 Dec" from "2025-12-22". */
export function formatDay(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** "Mon 22 Dec, 1:05 pm" in TIME_ZONE. */
export function formatDateTime(value: Date | string | null): string | null {
  if (!value) return null;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  });
}

export function stageLabel(match: Pick<Match, 'stage' | 'pool' | 'round' | 'slot'>): string {
  if (match.stage === 'final') return 'Final';
  if (match.stage === 'semi') return `Semi-final ${match.slot ?? ''}`.trim();
  return `Pool ${match.pool ?? '?'} · Round ${match.round ?? '?'}`;
}

export function stageFormat(stage: Stage): string {
  return stage === 'pool' ? 'One frame' : 'Best of 3 frames';
}

export function nameOf(players: Player[], id: string | null): string {
  return playerName(players, id);
}

/** Short result text, for example "2–1", "Walkover", "Void", or null when there is no result. */
export function scoreText(match: Match): string | null {
  if (match.outcome === null) return null;
  if (match.outcome === 'void') return 'Void';
  if (match.outcome === 'walkover') return 'Walkover';
  if (match.gamesA === null || match.gamesB === null) return 'Played';
  return `${match.gamesA}–${match.gamesB}`;
}

export function sortByPlayed(matches: Match[]): Match[] {
  const time = (m: Match) => new Date(m.playedAt ?? m.updatedAt).getTime();
  return [...matches].sort((a, b) => time(b) - time(a));
}

export function sortFixtures(matches: Match[]): Match[] {
  const stageOrder = { pool: 0, semi: 1, final: 2 } as const;
  return [...matches].sort(
    (a, b) =>
      stageOrder[a.stage] - stageOrder[b.stage] ||
      (a.round ?? 0) - (b.round ?? 0) ||
      (a.pool ?? '').localeCompare(b.pool ?? '') ||
      (a.slot ?? 0) - (b.slot ?? 0),
  );
}
