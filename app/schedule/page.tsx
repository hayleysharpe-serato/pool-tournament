import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import type { Metadata } from 'next';
import { loadStateWithViewer } from '@/app/_lib/state';
import { currentRound, formatDay, isPublished, sortFixtures } from '@/components/format';
import { MatchList, MatchRow } from '@/components/match-row';
import { Empty, PageHeader, Section } from '@/components/ui';
import { visibleMatches } from '@/lib/tournament';
import type { Match } from '@/lib/tournament/types';

export const metadata: Metadata = { title: 'Schedule' };

async function ScheduleContent() {
  const { state, viewer } = await loadStateWithViewer();
  const myId = viewer.player?.id ?? null;
  const { phase, dates } = state.settings;

  if (!isPublished(phase)) {
    return (
      <div>
        <PageHeader title="Schedule" />
        <Empty>The schedule shows here when the admin publishes Round 1.</Empty>
      </div>
    );
  }

  const visible = sortFixtures(visibleMatches(phase, state.matches));
  const round = currentRound(phase);
  const groups: { title: string; date: string | null; matches: Match[]; earlier: boolean }[] = [
    ...([1, 2, 3] as const).map((r) => ({
      title: `Round ${r}`,
      date: dates[`r${r}`],
      matches: visible.filter((m) => m.stage === 'pool' && m.round === r),
      earlier: round !== null && r < round,
    })),
    { title: 'Semi-finals', date: dates.semis, matches: visible.filter((m) => m.stage === 'semi'), earlier: false },
    { title: 'Final', date: dates.final, matches: visible.filter((m) => m.stage === 'final'), earlier: false },
  ];

  return (
    <div>
      <PageHeader title="Schedule">Published fixtures by round. Tap a match to enter or see the result.</PageHeader>
      {groups
        .filter((g) => g.matches.length > 0)
        .map((g) => {
          const open = g.matches.filter((m) => m.outcome === null).length;
          return (
            <Section
              key={g.title}
              title={g.title}
              action={
                <span className="text-xs text-zinc-500">
                  {g.date ? `Target ${formatDay(g.date)} · ` : ''}
                  {open === 0 ? 'All done' : `${open} to play`}
                </span>
              }
            >
              <MatchList>
                {g.matches.map((m) => (
                  <MatchRow myId={myId}
                    key={m.id}
                    match={m}
                    players={state.players}
                    showStage={m.stage !== 'final'}
                    catchUp={g.earlier && m.outcome === null && round !== null}
                  />
                ))}
              </MatchList>
            </Section>
          );
        })}
    </div>
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScheduleContent />
    </Suspense>
  );
}
