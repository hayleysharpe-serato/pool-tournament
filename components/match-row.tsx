import Link from 'next/link';
import type { Match, Player, RoundDates } from '@/lib/tournament/types';
import { formatDay, matchDate, scoreText, stageLabel } from './format';
import { PlayerName } from './player-name';
import { Badge } from './ui';

function PlayerLine({ players, id, won, games }: { players: Player[]; id: string; won: boolean; games: number | null }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 items-center">
        <PlayerName players={players} id={id} className={won ? 'font-semibold' : ''} />
        {won ? <span className="sr-only"> (winner)</span> : null}
      </span>
      {games !== null ? <span className={`tabular-nums ${won ? 'font-semibold' : 'text-zinc-500'}`}>{games}</span> : null}
    </div>
  );
}

/** One match as a tappable card. Shows the result, or "Enter result" when it is open and the signed-in player's own. */
export function MatchRow({
  match,
  players,
  dates,
  showStage = true,
  catchUp = false,
  href,
  label,
  myId,
}: {
  match: Match;
  players: Player[];
  dates?: RoundDates;
  showStage?: boolean;
  catchUp?: boolean;
  /** Defaults to the match page. */
  href?: string;
  /** Replaces the stage text, for example "Pool A" when the round is already clear. */
  label?: string;
  /** The signed-in player. Their own open matches say "Enter result"; others say "To play". */
  myId?: string | null;
}) {
  const mine = myId != null && (match.playerAId === myId || match.playerBId === myId);
  const score = scoreText(match);
  const due = dates ? formatDay(matchDate(match, dates)) : null;
  const aWon = match.winnerId !== null && match.winnerId === match.playerAId;
  const bWon = match.winnerId !== null && match.winnerId === match.playerBId;
  const showGames = match.outcome === 'played' && match.stage !== 'pool';

  return (
    <Link
      href={href ?? `/match/${match.id}`}
      className="block rounded-xl border border-zinc-200 bg-white p-3 shadow-sm active:bg-zinc-50 hover:border-emerald-600 dark:border-zinc-800 dark:bg-zinc-900 dark:active:bg-zinc-800"
    >
      {showStage || catchUp || due || mine ? (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          {showStage ? <span>{label ?? stageLabel(match)}</span> : null}
          {mine ? <Badge tone="green">Your match</Badge> : null}
          {catchUp ? <Badge tone="amber">Catch-up</Badge> : null}
          {due && match.outcome === null ? <span>Target {due}</span> : null}
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 space-y-1 text-base">
          <PlayerLine players={players} id={match.playerAId} won={aWon} games={showGames ? match.gamesA : null} />
          <PlayerLine players={players} id={match.playerBId} won={bWon} games={showGames ? match.gamesB : null} />
        </div>
        <div className="shrink-0 text-right">
          {score === null && mine ? (
            <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Enter result ›</span>
          ) : score === null ? (
            <span className="text-sm text-zinc-500">To play</span>
          ) : match.outcome === 'void' ? (
            <Badge>Void</Badge>
          ) : match.outcome === 'walkover' ? (
            <Badge tone="blue">Walkover</Badge>
          ) : (
            <Badge tone="green">Played</Badge>
          )}
        </div>
      </div>
    </Link>
  );
}

export function MatchList({ children }: { children: React.ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}
