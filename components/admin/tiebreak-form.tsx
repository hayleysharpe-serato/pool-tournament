'use client';

import { useState } from 'react';
import { setTiebreak } from '@/app/actions';
import type { PoolId } from '@/lib/tournament/types';
import { buttonClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

/** Admin enters the winner of a pool play-off frame. */
export function TiebreakForm({ pool, candidates }: { pool: PoolId; candidates: { id: string; name: string }[] }) {
  const { run, pending, error } = useAction();
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const winner = candidates.find((c) => c.id === winnerId);

  return (
    <div>
      <p className="mb-2 text-sm">
        Tied: {candidates.map((c) => c.name).join(', ')}. Who won the play-off frame?
      </p>
      <div className="flex flex-wrap gap-2">
        {candidates.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={winnerId === c.id}
            className={`${buttonClass.secondary} ${winnerId === c.id ? 'border-emerald-600 ring-2 ring-emerald-600/30' : ''}`}
            onClick={() => setWinnerId(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>
      {winner ? (
        <div className="mt-3">
          <button
            type="button"
            className={buttonClass.primary}
            disabled={pending}
            onClick={() => run(() => setTiebreak({ pool, winnerId: winner.id }), () => setWinnerId(null))}
          >
            {pending ? 'Saving…' : `Save: ${winner.name} wins Pool ${pool}`}
          </button>
        </div>
      ) : null}
      <ErrorText error={error} />
    </div>
  );
}
