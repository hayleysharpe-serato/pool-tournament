import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import type { Metadata } from 'next';
import { adminLogout, removePlayer } from '@/app/actions';
import { loadStateUnchecked } from '@/app/_lib/state';
import { RulesForm } from '@/components/admin/rules-form';
import { DEFAULT_RULES } from '@/components/default-rules';
import { PlayerRow } from '@/components/admin/player-row';
import { ActionButton } from '@/components/action-button';
import { AddPlayerForm } from '@/components/admin/add-player-form';
import { LoginForm } from '@/components/admin/login-form';
import { PublishPanel, type Lookups } from '@/components/admin/publish-panel';
import { ResetForm } from '@/components/admin/reset-form';
import { ResultEditor } from '@/components/admin/result-editor';
import { SettingsForm } from '@/components/admin/settings-form';
import { TiebreakForm } from '@/components/admin/tiebreak-form';
import { formatDateTime, nameOf, PHASE_LABEL, sortFixtures, stageLabel } from '@/components/format';
import { Badge, Card, Empty, Notice, PageHeader, Section, TextLink } from '@/components/ui';
import { isAdmin } from '@/lib/auth';
import { getResultLog } from '@/lib/data';
import { allStandings, isLockedForAdmin, visibleMatches } from '@/lib/tournament';
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  POOL_IDS,
  type Match,
  type Player,
  type ResultSnapshot,
} from '@/lib/tournament/types';

export const metadata: Metadata = { title: 'Admin' };

const LOG_LIMIT = 50;

function snapshotText(s: ResultSnapshot, match: Match | undefined, players: Player[]): string {
  if (s.outcome === null) return 'no result';
  if (s.outcome === 'void') return 'void';
  const winner = nameOf(players, s.winnerId);
  if (s.outcome === 'walkover') return `walkover to ${winner}`;
  if (match && match.stage !== 'pool' && s.gamesA !== null && s.gamesB !== null) {
    return `${winner} won ${Math.max(s.gamesA, s.gamesB)}–${Math.min(s.gamesA, s.gamesB)}`;
  }
  return `${winner} won`;
}

function matchTitle(m: Match, players: Player[]): string {
  return `${stageLabel(m)}: ${nameOf(players, m.playerAId)} v ${nameOf(players, m.playerBId)}`;
}

async function AdminContent() {
  const state = await loadStateUnchecked();
  if (!(await isAdmin())) {
    return (
      <div>
        <PageHeader title="Admin">Sign in to run the tournament.</PageHeader>
        <Card>
          <LoginForm />
        </Card>
      </div>
    );
  }

  const log = await getResultLog();
  const { settings, players, matches } = state;
  const { phase } = settings;
  const canEditPlayers = phase === 'setup' || phase === 'drawn';
  const lookups: Lookups = {
    players: Object.fromEntries(players.map((p) => [p.id, p.name])),
    matches: Object.fromEntries(matches.map((m) => [m.id, matchTitle(m, players)])),
  };
  const matchById = new Map(matches.map((m) => [m.id, m]));

  // Unpublished pool rounds are open to the admin too, but they are not settled before they are published.
  const editable = sortFixtures(visibleMatches(phase, matches).filter((m) => !isLockedForAdmin(phase, m)));
  const openFirst = [...editable.filter((m) => m.outcome === null), ...editable.filter((m) => m.outcome !== null)];
  const openCount = editable.filter((m) => m.outcome === null).length;

  const inPoolRounds = phase === 'r1' || phase === 'r2' || phase === 'r3';
  const standings = inPoolRounds ? allStandings(state) : [];
  const playoffs = standings.filter((s) => s.winner.status === 'needs-playoff');

  return (
    <div>
      <PageHeader title="Admin">
        <div className="flex items-center justify-between gap-3">
          <span>
            Phase: <span className="font-semibold text-zinc-900 dark:text-zinc-100">{PHASE_LABEL[phase]}</span>
          </span>
          <ActionButton action={adminLogout} label="Sign out" pendingLabel="Signing out…" variant="small" />
        </div>
      </PageHeader>

      <Section title="Publish">
        <Card>
          <PublishPanel phase={phase} lookups={lookups} />
        </Card>
      </Section>

      {playoffs.length > 0 ? (
        <Section title="Play-offs">
          <div className="space-y-3">
            {playoffs.map((s) =>
              s.winner.status === 'needs-playoff' ? (
                <Card key={s.pool}>
                  <h3 className="mb-2 font-semibold">Pool {s.pool}</h3>
                  <TiebreakForm
                    pool={s.pool}
                    candidates={s.winner.playerIds.map((id) => ({ id, name: nameOf(players, id) }))}
                  />
                </Card>
              ) : null,
            )}
          </div>
        </Section>
      ) : null}

      {editable.length > 0 ? (
        <Section
          title="Results in this stage"
          action={<span className="text-xs text-zinc-500">{openCount === 0 ? 'All done' : `${openCount} open`}</span>}
        >
          {phase === 'r3' && openCount > 0 ? (
            <div className="mb-3">
              <Notice tone="amber">Settle every open game (result, walkover or void) before you publish the semi-finals.</Notice>
            </div>
          ) : null}
          <ul className="space-y-2">
            {openFirst.map((m) => (
              <li
                key={m.id}
                id={`m-${m.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">{stageLabel(m)}</p>
                  <p className="font-medium">
                    {nameOf(players, m.playerAId)} v {nameOf(players, m.playerBId)}
                  </p>
                  <p className="text-sm">
                    {m.outcome === null ? (
                      <Badge tone="amber">Open</Badge>
                    ) : (
                      <span className="text-zinc-600 dark:text-zinc-400">{snapshotText(m, m, players)}</span>
                    )}
                  </p>
                </div>
                <ResultEditor
                  matchId={m.id}
                  stage={m.stage}
                  a={{ id: m.playerAId, name: nameOf(players, m.playerAId) }}
                  b={{ id: m.playerBId, name: nameOf(players, m.playerBId) }}
                  hasResult={m.outcome !== null}
                />
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {phase === 'drawn' ? (
        <Section title="The draw (only you can see this)">
          <div className="grid gap-3 sm:grid-cols-2">
            {POOL_IDS.map((pool) => {
              const poolPlayers = players.filter((p) => p.pool === pool);
              if (poolPlayers.length === 0) return null;
              const fixtures = sortFixtures(matches.filter((m) => m.stage === 'pool' && m.pool === pool));
              return (
                <Card key={pool}>
                  <h3 className="font-semibold">Pool {pool}</h3>
                  <p className="mb-2 text-sm text-zinc-600 dark:text-zinc-400">{poolPlayers.map((p) => p.name).join(', ')}</p>
                  <ul className="space-y-1 text-sm">
                    {fixtures.map((m) => (
                      <li key={m.id}>
                        <span className="text-zinc-500">R{m.round}</span> {nameOf(players, m.playerAId)} v{' '}
                        {nameOf(players, m.playerBId)}
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </div>
        </Section>
      ) : null}

      <Section
        title="Players"
        action={
          <span className="text-xs text-zinc-500">
            {players.length} players ({MIN_PLAYERS}–{MAX_PLAYERS} needed)
          </span>
        }
      >
        <Card>
          {players.length === 0 ? (
            <Empty>No players yet.</Empty>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {[...players]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((p) => (
                  <PlayerRow
                    key={p.id}
                    playerId={p.id}
                    name={p.name}
                    pool={p.pool}
                    hasPin={p.hasPin ?? false}
                    remove={canEditPlayers ? removePlayer.bind(null, p.id) : undefined}
                    removeQuestion={
                      phase === 'drawn'
                        ? `Remove ${p.name}? This cancels the draw and goes back to set-up.`
                        : `Remove ${p.name}?`
                    }
                  />
                ))}
            </ul>
          )}
          {canEditPlayers ? (
            <AddPlayerForm />
          ) : (
            <p className="mt-2 text-xs text-zinc-500">Players are fixed after Round 1 is published.</p>
          )}
          {phase === 'drawn' ? (
            <p className="mt-2 text-xs text-zinc-500">Adding or removing a player now means you need to draw again.</p>
          ) : null}
        </Card>
      </Section>

      <Section title="Rules" action={<TextLink href="/rules">View page</TextLink>}>
        <Card>
          <RulesForm rules={settings.rules || DEFAULT_RULES} />
        </Card>
      </Section>

      <Section title="Name and dates">
        <Card>
          <SettingsForm name={settings.name} dates={settings.dates} />
        </Card>
      </Section>

      <Section title="Result log">
        {log.length === 0 ? (
          <Empty>No changes yet.</Empty>
        ) : (
          <Card>
            <ol className="divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
              {log.slice(0, LOG_LIMIT).map((entry) => {
                const m = matchById.get(entry.matchId);
                return (
                  <li key={entry.id} className="py-2">
                    <p className="text-xs text-zinc-500">
                      {formatDateTime(entry.changedAt)} · by{' '}
                      {entry.byPlayerId ? nameOf(players, entry.byPlayerId) : entry.by}
                    </p>
                    <p className="font-medium">{m ? matchTitle(m, players) : 'Deleted match'}</p>
                    <p>
                      {snapshotText(entry.before, m, players)} → {snapshotText(entry.after, m, players)}
                    </p>
                  </li>
                );
              })}
            </ol>
            {log.length > LOG_LIMIT ? (
              <p className="mt-2 text-xs text-zinc-500">Showing the newest {LOG_LIMIT} of {log.length} changes.</p>
            ) : null}
          </Card>
        )}
      </Section>

      <Section title="Reset">
        <Card className="border-red-200 dark:border-red-900">
          <ResetForm />
        </Card>
      </Section>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminContent />
    </Suspense>
  );
}
