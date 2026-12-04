import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import { loadStateWithViewer } from '@/app/_lib/state';
import { Bracket } from '@/components/bracket';
import { currentRound, formatDay, isPublished, nameOf, PHASE_LABEL, phaseDate, sortFixtures } from '@/components/format';
import { MatchList, MatchRow } from '@/components/match-row';
import { PoolGrid, PoolTable } from '@/components/pool-table';
import { Card, Empty, Notice, PageHeader, Section, TextLink } from '@/components/ui';
import { allStandings, visibleMatches } from '@/lib/tournament';
import { POOL_IDS } from '@/lib/tournament/types';

async function StatusContent() {
  const { state, viewer } = await loadStateWithViewer();
  const myId = viewer.player?.id ?? null;
  const { settings, players } = state;
  const { phase, dates } = settings;

  if (!isPublished(phase)) {
    return (
      <div>
        <PageHeader title={settings.name || 'Cue Point'} />
        <Card>
          <p className="text-lg font-semibold">Draw coming soon</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            The pools and fixtures show here when the admin publishes Round 1.
          </p>
          {dates.r1 ? <p className="mt-2 text-sm">Round 1 target: {formatDay(dates.r1)}</p> : null}
        </Card>
      </div>
    );
  }

  const visible = visibleMatches(phase, state.matches);
  const round = currentRound(phase);
  const poolMatches = visible.filter((m) => m.stage === 'pool');
  const knockout = visible.filter((m) => m.stage !== 'pool');
  const thisRound = round ? sortFixtures(poolMatches.filter((m) => m.round === round)) : [];
  const catchUp = round ? sortFixtures(poolMatches.filter((m) => m.round !== null && m.round < round && m.outcome === null)) : [];
  const standings = allStandings(state);
  const poolsSettled = phase === 'semis' || phase === 'final' || phase === 'finished';
  const final = knockout.find((m) => m.stage === 'final');
  const championId = phase === 'finished' ? final?.winnerId ?? null : null;
  const target = formatDay(phaseDate(phase, dates));

  return (
    <div>
      <PageHeader title={settings.name || 'Cue Point'}>
        Now: <span className="font-semibold text-zinc-900 dark:text-zinc-100">{PHASE_LABEL[phase]}</span>
        {target ? <> · target {target}</> : null}
      </PageHeader>

      {championId ? (
        <div className="mb-8 rounded-2xl bg-emerald-700 p-5 text-white shadow dark:bg-emerald-800">
          <p className="text-sm uppercase tracking-wide text-emerald-100">Champion</p>
          <p className="mt-1 text-3xl font-bold">{nameOf(players, championId)}</p>
        </div>
      ) : null}

      {round ? (
        <Section title={`Round ${round} fixtures`} action={<TextLink href="/schedule">Full schedule</TextLink>}>
          {thisRound.length === 0 ? (
            <Empty>No fixtures this round.</Empty>
          ) : (
            <MatchList>
              {thisRound.map((m) => (
                <MatchRow myId={myId} key={m.id} match={m} players={players} dates={dates} label={`Pool ${m.pool}`} />
              ))}
            </MatchList>
          )}
          <p className="mt-2 text-xs text-zinc-500">A pool of 3 has one player with a bye each round.</p>
        </Section>
      ) : null}

      {catchUp.length > 0 ? (
        <Section title="Catch-up games">
          <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
            Games from earlier rounds that are still to play. They stay open until the semi-finals.
          </p>
          <MatchList>
            {catchUp.map((m) => (
              <MatchRow myId={myId} key={m.id} match={m} players={players} dates={dates} catchUp />
            ))}
          </MatchList>
        </Section>
      ) : null}

      {knockout.length > 0 ? (
        <Section title="Knockout">
          <Bracket matches={knockout} players={players} />
        </Section>
      ) : null}

      <Section title="Pool tables">
        <PoolGrid>
          {standings
            .filter((s) => POOL_IDS.includes(s.pool))
            .map((s) => (
              <PoolTable key={s.pool} standing={s} players={players} showWinner={poolsSettled || s.complete} />
            ))}
        </PoolGrid>
        <p className="mt-2 text-xs text-zinc-500">
          Ranked by wins, then head-to-head. A tie that head-to-head cannot break goes to a play-off frame.
        </p>
      </Section>

      {phase === 'r3' || phase === 'r2' || phase === 'r1' ? (
        <Notice>
          Played a game? Tap it above to enter the result. The pool winners go to the semi-finals.
        </Notice>
      ) : null}
    </div>
  );
}

export default function StatusPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StatusContent />
    </Suspense>
  );
}
