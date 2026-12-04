import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadStateWithViewer } from '@/app/_lib/state';
import { formatDateTime, formatDay, matchDate, nameOf, stageFormat, stageLabel } from '@/components/format';
import { ResultForm } from '@/components/result-form';
import { Badge, Card, Notice, PageHeader, TextLink } from '@/components/ui';
import { isLockedForPlayers, visibleMatches } from '@/lib/tournament';
import type { Match, Player } from '@/lib/tournament/types';

export const metadata: Metadata = { title: 'Match' };

function ResultSummary({ match, players }: { match: Match; players: Player[] }) {
  if (match.outcome === null) return <p className="text-zinc-600 dark:text-zinc-400">Not played yet.</p>;
  if (match.outcome === 'void') return <p>Void: this game counts for nobody.</p>;
  const winner = nameOf(players, match.winnerId);
  if (match.outcome === 'walkover') return <p>Walkover to <span className="font-semibold">{winner}</span>.</p>;
  const score =
    match.stage !== 'pool' && match.gamesA !== null && match.gamesB !== null
      ? ` ${Math.max(match.gamesA, match.gamesB)}–${Math.min(match.gamesA, match.gamesB)}`
      : '';
  return (
    <p>
      <span className="font-semibold">{winner}</span> won{score}.
    </p>
  );
}

async function MatchContent({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { state, viewer }] = await Promise.all([params, loadStateWithViewer()]);
  const { phase, dates } = state.settings;
  const match = visibleMatches(phase, state.matches).find((m) => m.id === id);
  if (!match) notFound();

  const nameA = nameOf(state.players, match.playerAId);
  const nameB = nameOf(state.players, match.playerBId);
  const locked = isLockedForPlayers(phase, match);
  const me = viewer.player?.id;
  const inMatch = me !== undefined && (match.playerAId === me || match.playerBId === me);
  const due = formatDay(matchDate(match, dates));

  return (
    <div>
      <PageHeader title={`${nameA} v ${nameB}`}>
        {stageLabel(match)} · {stageFormat(match.stage)}
        {due ? <> · target {due}</> : null}
      </PageHeader>

      <Card className="mb-5">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="font-semibold">Result</h2>
          {locked ? <Badge>Locked</Badge> : null}
        </div>
        <ResultSummary match={match} players={state.players} />
        {match.playedAt ? (
          <p className="mt-1 text-xs text-zinc-500">Entered {formatDateTime(match.playedAt)}</p>
        ) : null}
      </Card>

      {locked ? (
        <Notice>This result is locked. Ask the admin if it is wrong.</Notice>
      ) : !inMatch ? (
        <Notice>
          Only {nameA} and {nameB} can enter this result.
          {viewer.isAdmin ? ' As admin, you can change it on the Admin page.' : null}
        </Notice>
      ) : (
        <Card>
          <h2 className="mb-1 font-semibold">{match.outcome === null ? 'Enter the result' : 'Change the result'}</h2>
          <ResultForm
            matchId={match.id}
            stage={match.stage}
            nameA={nameA}
            nameB={nameB}
            hasResult={match.outcome !== null}
          />
        </Card>
      )}

      <div className="mt-6">
        <TextLink href="/">‹ Back to status</TextLink>
      </div>
    </div>
  );
}

export default function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MatchContent params={params} />
    </Suspense>
  );
}
