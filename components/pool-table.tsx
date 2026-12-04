import type { Player, PoolStanding } from '@/lib/tournament/types';
import { PlayerName } from './player-name';
import { Badge } from './ui';

/** Pool standings table. showWinner: mark the decided pool winner (only once the pool is complete). */
export function PoolTable({
  standing,
  players,
  showWinner,
}: {
  standing: PoolStanding;
  players: Player[];
  showWinner: boolean;
}) {
  const winnerId = standing.winner.status === 'decided' ? standing.winner.playerId : null;
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <h3 className="font-semibold">Pool {standing.pool}</h3>
        {showWinner && standing.winner.status === 'needs-playoff' ? <Badge tone="amber">Play-off needed</Badge> : null}
        {showWinner && standing.complete && winnerId ? <Badge tone="green">Complete</Badge> : null}
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-zinc-500">
            <th className="w-8 px-3 py-1.5 font-medium">#</th>
            <th className="px-1 py-1.5 font-medium">Player</th>
            <th className="w-9 px-1 py-1.5 text-center font-medium" title="Played">
              P
            </th>
            <th className="w-9 px-1 py-1.5 text-center font-medium" title="Won">
              W
            </th>
            <th className="w-9 px-3 py-1.5 text-center font-medium" title="Lost">
              L
            </th>
          </tr>
        </thead>
        <tbody>
          {standing.rows.map((row) => {
            const isWinner = showWinner && row.playerId === winnerId;
            return (
              <tr key={row.playerId} className={`border-t border-zinc-100 dark:border-zinc-800 ${isWinner ? 'bg-emerald-50 dark:bg-emerald-950/40' : ''}`}>
                <td className="px-3 py-2 tabular-nums text-zinc-500">{row.rank}</td>
                <td className="px-1 py-2">
                  <PlayerName players={players} id={row.playerId} className={isWinner ? 'font-semibold' : ''} />
                  {isWinner ? <span className="ml-1.5 text-xs text-emerald-700 dark:text-emerald-400">Pool winner</span> : null}
                </td>
                <td className="px-1 py-2 text-center tabular-nums">{row.played}</td>
                <td className="px-1 py-2 text-center font-semibold tabular-nums">{row.wins}</td>
                <td className="px-3 py-2 text-center tabular-nums">{row.losses}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function PoolGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}
