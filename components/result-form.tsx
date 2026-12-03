'use client';

import Link from 'next/link';
import { useState } from 'react';
import { submitResult } from '@/app/actions';
import type { Stage } from '@/lib/tournament/types';
import { buttonClass } from './ui';
import { ErrorText, useAction } from './use-action';

interface Choice {
  gamesA: number;
  gamesB: number;
  label: string;
}

function choices(stage: Stage, nameA: string, nameB: string): Choice[] {
  if (stage === 'pool') {
    return [
      { gamesA: 1, gamesB: 0, label: `${nameA} won` },
      { gamesA: 0, gamesB: 1, label: `${nameB} won` },
    ];
  }
  return [
    { gamesA: 2, gamesB: 0, label: `${nameA} won 2–0` },
    { gamesA: 2, gamesB: 1, label: `${nameA} won 2–1` },
    { gamesA: 0, gamesB: 2, label: `${nameB} won 2–0` },
    { gamesA: 1, gamesB: 2, label: `${nameB} won 2–1` },
  ];
}

function summary(choice: Choice, stage: Stage, nameA: string, nameB: string): string {
  const aWon = choice.gamesA > choice.gamesB;
  const [winner, loser] = aWon ? [nameA, nameB] : [nameB, nameA];
  if (stage === 'pool') return `${winner} beat ${loser}.`;
  const high = Math.max(choice.gamesA, choice.gamesB);
  const low = Math.min(choice.gamesA, choice.gamesB);
  return `${winner} beat ${loser} ${high}–${low}.`;
}

/** Player result entry: pick the result, then confirm it. */
export function ResultForm({
  matchId,
  stage,
  nameA,
  nameB,
  hasResult,
}: {
  matchId: string;
  stage: Stage;
  nameA: string;
  nameB: string;
  hasResult: boolean;
}) {
  const { run, pending, error } = useAction();
  const [picked, setPicked] = useState<Choice | null>(null);
  const [saved, setSaved] = useState(false);

  if (saved) {
    return (
      <div className="space-y-3">
        <p role="status" className="rounded-xl bg-emerald-100 px-4 py-3 font-medium text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
          Result saved.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/" className={buttonClass.primary}>
            Back to status
          </Link>
          <button type="button" className={buttonClass.secondary} onClick={() => setSaved(false)}>
            Change it
          </button>
        </div>
      </div>
    );
  }

  if (picked) {
    return (
      <div className="space-y-3">
        <p className="text-lg font-semibold">{summary(picked, stage, nameA, nameB)}</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">Is this correct? Everyone sees the result at once.</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={buttonClass.primary}
            disabled={pending}
            onClick={() =>
              run(
                () => submitResult({ matchId, gamesA: picked.gamesA, gamesB: picked.gamesB }),
                () => {
                  setPicked(null);
                  setSaved(true);
                },
              )
            }
          >
            {pending ? 'Saving…' : 'Yes, save result'}
          </button>
          <button type="button" className={buttonClass.secondary} disabled={pending} onClick={() => setPicked(null)}>
            Back
          </button>
        </div>
        <ErrorText error={error} />
      </div>
    );
  }

  return (
    <div>
      <p className="mb-3 text-sm text-zinc-600 dark:text-zinc-400">
        {hasResult ? 'Change the result: pick the correct one.' : 'Who won?'}
      </p>
      <div className={`grid gap-2 ${stage === 'pool' ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        {choices(stage, nameA, nameB).map((choice) => (
          <button
            key={`${choice.gamesA}-${choice.gamesB}`}
            type="button"
            className="min-h-14 rounded-xl border-2 border-zinc-300 bg-white px-4 py-3 text-left text-base font-semibold hover:border-emerald-600 active:bg-emerald-50 dark:border-zinc-700 dark:bg-zinc-900 dark:active:bg-emerald-950"
            onClick={() => setPicked(choice)}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  );
}
