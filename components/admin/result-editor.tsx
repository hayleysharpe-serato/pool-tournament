'use client';

import { useState } from 'react';
import { adminClearResult, adminSetResult } from '@/app/actions';
import type { Stage } from '@/lib/tournament/types';
import { buttonClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

type Input = Parameters<typeof adminSetResult>[0];

interface Option {
  key: string;
  label: string;
  /** null means clear the result */
  input: Input | null;
}

function options(matchId: string, stage: Stage, a: { id: string; name: string }, b: { id: string; name: string }): Option[] {
  const played: Option[] =
    stage === 'pool'
      ? [
          { key: 'a', label: `${a.name} won`, input: { matchId, outcome: 'played', gamesA: 1, gamesB: 0 } },
          { key: 'b', label: `${b.name} won`, input: { matchId, outcome: 'played', gamesA: 0, gamesB: 1 } },
        ]
      : [
          { key: 'a20', label: `${a.name} 2–0`, input: { matchId, outcome: 'played', gamesA: 2, gamesB: 0 } },
          { key: 'a21', label: `${a.name} 2–1`, input: { matchId, outcome: 'played', gamesA: 2, gamesB: 1 } },
          { key: 'b20', label: `${b.name} 2–0`, input: { matchId, outcome: 'played', gamesA: 0, gamesB: 2 } },
          { key: 'b21', label: `${b.name} 2–1`, input: { matchId, outcome: 'played', gamesA: 1, gamesB: 2 } },
        ];
  const settle: Option[] = [
    { key: 'wa', label: `Walkover to ${a.name}`, input: { matchId, outcome: 'walkover', winnerId: a.id } },
    { key: 'wb', label: `Walkover to ${b.name}`, input: { matchId, outcome: 'walkover', winnerId: b.id } },
  ];
  // Void only makes sense for pool games: a knockout match needs a winner.
  if (stage === 'pool') settle.push({ key: 'void', label: 'Void (counts for nobody)', input: { matchId, outcome: 'void' } });
  return [...played, ...settle];
}

/** Admin controls to set, correct or clear one result. Pick an option, then save. */
export function ResultEditor({
  matchId,
  stage,
  a,
  b,
  hasResult,
}: {
  matchId: string;
  stage: Stage;
  a: { id: string; name: string };
  b: { id: string; name: string };
  hasResult: boolean;
}) {
  const { run, pending, error } = useAction();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Option | null>(null);

  if (!open) {
    return (
      <button type="button" className={buttonClass.small} onClick={() => setOpen(true)}>
        {hasResult ? 'Edit' : 'Settle'}
      </button>
    );
  }

  const all = options(matchId, stage, a, b);
  if (hasResult) all.push({ key: 'clear', label: 'Clear result (back to unplayed)', input: null });

  const close = () => {
    setOpen(false);
    setChoice(null);
  };

  return (
    <div className="mt-2 w-full rounded-lg bg-zinc-50 p-3 dark:bg-zinc-950">
      <div className="grid gap-2 sm:grid-cols-2">
        {all.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={choice?.key === o.key}
            className={`${buttonClass.small} justify-start text-left ${
              choice?.key === o.key ? 'border-emerald-600 ring-2 ring-emerald-600/30' : ''
            }`}
            onClick={() => setChoice(o)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={buttonClass.primary}
          disabled={pending || !choice}
          onClick={() => {
            if (!choice) return;
            const input = choice.input;
            run(() => (input ? adminSetResult(input) : adminClearResult(matchId)), close);
          }}
        >
          {pending ? 'Saving…' : choice ? `Save: ${choice.label}` : 'Pick an option'}
        </button>
        <button type="button" className={buttonClass.secondary} disabled={pending} onClick={close}>
          Cancel
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}
