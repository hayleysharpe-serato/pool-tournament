import Link from 'next/link';
import type { Match, Player } from '@/lib/tournament/types';
import { scoreText } from './format';
import { PlayerName } from './player-name';

function Slot({ match, players, title }: { match: Match | undefined; players: Player[]; title: string }) {
  if (!match) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm text-zinc-500 dark:border-zinc-700">
        <div className="mb-1 text-xs">{title}</div>
        To be decided
      </div>
    );
  }
  const line = (id: string, games: number | null) => {
    const won = match.winnerId === id;
    return (
      <div className="flex justify-between gap-2">
        <PlayerName players={players} id={id} className={won ? 'font-semibold' : ''} />
        {match.outcome === 'played' && games !== null ? (
          <span className={`tabular-nums ${won ? 'font-semibold' : 'text-zinc-500'}`}>{games}</span>
        ) : null}
      </div>
    );
  };
  const score = scoreText(match);
  return (
    <Link
      href={`/match/${match.id}`}
      className="block rounded-xl border border-zinc-200 bg-white p-3 shadow-sm hover:border-emerald-600 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-1 flex justify-between text-xs text-zinc-500">
        <span>{title}</span>
        <span>{score === null ? 'To play' : score === 'Walkover' || score === 'Void' ? score : 'Played'}</span>
      </div>
      <div className="space-y-1">
        {line(match.playerAId, match.gamesA)}
        {line(match.playerBId, match.gamesB)}
      </div>
    </Link>
  );
}

/** Semi-finals and final. Pass only visible knockout matches. */
export function Bracket({ matches, players }: { matches: Match[]; players: Player[] }) {
  const semi1 = matches.find((m) => m.stage === 'semi' && m.slot === 1);
  const semi2 = matches.find((m) => m.stage === 'semi' && m.slot === 2);
  const final = matches.find((m) => m.stage === 'final');
  return (
    <div className="grid items-center gap-3 sm:grid-cols-2">
      <div className="space-y-3">
        <Slot match={semi1} players={players} title="Semi-final 1 (Pool A v Pool D)" />
        <Slot match={semi2} players={players} title="Semi-final 2 (Pool B v Pool C)" />
      </div>
      <Slot match={final} players={players} title="Final" />
    </div>
  );
}
