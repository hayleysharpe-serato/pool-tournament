import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import type { Metadata } from 'next';
import { loadState } from '@/app/_lib/state';
import { formatDateTime, sortByPlayed } from '@/components/format';
import { MatchRow } from '@/components/match-row';
import { Empty, PageHeader } from '@/components/ui';
import { visibleMatches } from '@/lib/tournament';

export const metadata: Metadata = { title: 'Results' };

async function ResultsContent() {
  const state = await loadState();
  const done = sortByPlayed(visibleMatches(state.settings.phase, state.matches).filter((m) => m.outcome !== null));

  return (
    <div>
      <PageHeader title="Results">Newest first.</PageHeader>
      {done.length === 0 ? (
        <Empty>No results yet.</Empty>
      ) : (
        <ol className="space-y-3">
          {done.map((m) => (
            <li key={m.id}>
              <p className="mb-1 text-xs text-zinc-500">{formatDateTime(m.playedAt ?? m.updatedAt)}</p>
              <MatchRow match={m} players={state.players} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ResultsContent />
    </Suspense>
  );
}
