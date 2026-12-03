'use client';

import { useState } from 'react';
import { advancePhase, drawTournament, previewNextPhase } from '@/app/actions';
import type { Blocker, Fixture, Phase } from '@/lib/tournament/types';
import { PHASE_LABEL } from '../format';
import { buttonClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

type Preview = { next: Phase | null; blockers: Blocker[]; fixtures: Fixture[] };

export interface Lookups {
  /** player id → name */
  players: Record<string, string>;
  /** match id → "Pool A · Round 1: Sam v Alex" */
  matches: Record<string, string>;
}

function blockerText(b: Blocker, l: Lookups): string {
  const names = (ids: string[]) => ids.map((id) => l.players[id] ?? 'Unknown').join(', ');
  switch (b.kind) {
    case 'player-count':
      return `You have ${b.count} players. The draw needs 12 to 16.`;
    case 'not-drawn':
      return 'Draw the pools first.';
    case 'open-game':
      return `Open game: ${l.matches[b.matchId] ?? b.matchId}. Enter a result, a walkover or void.`;
    case 'needs-playoff':
      return `Pool ${b.pool} needs a play-off between ${names(b.playerIds)}. Enter the winner below.`;
    case 'missing-result':
      return `No result yet: ${l.matches[b.matchId] ?? b.matchId}.`;
    case 'finished':
      return 'The tournament is finished.';
  }
}

function fixtureText(f: Fixture, l: Lookups): string {
  const title = f.stage === 'final' ? 'Final' : f.stage === 'semi' ? `Semi-final ${f.slot ?? ''}` : `Pool ${f.pool}`;
  return `${title}: ${l.players[f.playerAId] ?? '?'} v ${l.players[f.playerBId] ?? '?'}`;
}

/** What publishing does, by the phase it moves to. */
const PUBLISH_NOTE: Partial<Record<Phase, string>> = {
  r1: 'Players see the pools, the pool tables and the Round 1 fixtures.',
  r2: 'Players see the Round 2 fixtures. Open Round 1 games stay open as catch-up games.',
  r3: 'Players see the Round 3 fixtures. Open games stay open as catch-up games.',
  semis: 'Players see the semi-finals. Pool results lock.',
  final: 'Players see the final. Semi-final results lock.',
  finished: 'The champion shows on the status page. All results lock.',
};

export function PublishPanel({ phase, lookups }: { phase: Phase; lookups: Lookups }) {
  const { run, pending, error } = useAction();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmRedraw, setConfirmRedraw] = useState(false);

  if (phase === 'setup' || phase === 'drawn') {
    return (
      <div className="space-y-3">
        {phase === 'setup' ? (
          <p className="text-sm">Add 12 to 16 players, then draw. Only you see the draw until you publish Round 1.</p>
        ) : (
          <p className="text-sm">The draw is done. Only you can see it. Check it below, re-draw if you need to, then publish Round 1.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {phase === 'setup' ? (
            <button type="button" className={buttonClass.primary} disabled={pending} onClick={() => run(drawTournament)}>
              {pending ? 'Drawing…' : 'Draw pools and fixtures'}
            </button>
          ) : confirmRedraw ? (
            <>
              <button
                type="button"
                className={buttonClass.danger}
                disabled={pending}
                onClick={() => run(drawTournament, () => setConfirmRedraw(false))}
              >
                {pending ? 'Drawing…' : 'Yes, re-draw'}
              </button>
              <button type="button" className={buttonClass.secondary} onClick={() => setConfirmRedraw(false)}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" className={buttonClass.secondary} disabled={pending} onClick={() => setConfirmRedraw(true)}>
              Re-draw
            </button>
          )}
        </div>
        {confirmRedraw ? <p className="text-sm">This throws away the current pools and fixtures and makes new ones.</p> : null}
        <ErrorText error={error} />
        {phase === 'drawn' ? <NextStep preview={preview} setPreview={setPreview} lookups={lookups} /> : null}
      </div>
    );
  }

  if (phase === 'finished') {
    return <p className="text-sm">The tournament is finished. There is nothing more to publish.</p>;
  }

  return <NextStep preview={preview} setPreview={setPreview} lookups={lookups} />;
}

function NextStep({
  preview,
  setPreview,
  lookups,
}: {
  preview: Preview | null;
  setPreview: (p: Preview | null) => void;
  lookups: Lookups;
}) {
  const { run, pending, error, setError } = useAction();

  if (!preview) {
    return (
      <div>
        <button
          type="button"
          className={buttonClass.primary}
          disabled={pending}
          onClick={() =>
            run(previewNextPhase, (result) => {
              if (result.ok) setPreview({ next: result.next, blockers: result.blockers, fixtures: result.fixtures });
            })
          }
        >
          {pending ? 'Checking…' : 'Check the next phase'}
        </button>
        <ErrorText error={error} />
      </div>
    );
  }

  const { next, blockers, fixtures } = preview;
  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <p className="font-semibold">Next: {next ? PHASE_LABEL[next] : 'nothing'}</p>
      {next && PUBLISH_NOTE[next] ? <p className="text-sm">{PUBLISH_NOTE[next]}</p> : null}

      {fixtures.length > 0 ? (
        <div>
          <p className="mb-1 text-sm font-medium">Proposed matches</p>
          <ul className="list-inside list-disc text-sm">
            {fixtures.map((f, i) => (
              <li key={i}>{fixtureText(f, lookups)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {blockers.length > 0 ? (
        <div className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-200">
          <p className="mb-1 font-semibold">Fix these before you publish:</p>
          <ul className="list-inside list-disc space-y-1">
            {blockers.map((b, i) => (
              <li key={i}>{blockerText(b, lookups)}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {next && blockers.length === 0 ? (
          <button
            type="button"
            className={buttonClass.primary}
            disabled={pending}
            onClick={() => run(advancePhase, () => setPreview(null))}
          >
            {pending ? 'Publishing…' : `Publish ${PHASE_LABEL[next]}`}
          </button>
        ) : null}
        <button
          type="button"
          className={buttonClass.secondary}
          disabled={pending}
          onClick={() => {
            setError(null);
            setPreview(null);
          }}
        >
          {blockers.length > 0 ? 'Close' : 'Cancel'}
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}
