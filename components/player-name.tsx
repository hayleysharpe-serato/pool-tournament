import { MIN_STREAK } from '@/lib/tournament';
import type { Player } from '@/lib/tournament/types';
import { nameOf } from './format';
import { StreakMark } from './streak-mark';

/** A player's name, cut short when too long, with the chalk mark when they are on a win streak. */
export function PlayerName({ players, id, className = '' }: { players: Player[]; id: string; className?: string }) {
  const wins = players.find((p) => p.id === id)?.streak ?? 0;
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span className={`truncate ${className}`}>{nameOf(players, id)}</span>
      {wins >= MIN_STREAK ? <StreakMark wins={wins} /> : null}
    </span>
  );
}
