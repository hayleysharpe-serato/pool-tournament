'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { ActionResult } from '@/app/actions';

type AnyResult = ActionResult | { ok: true } | { ok: false; error: string };

/**
 * Runs a server action in a transition. On success it refreshes the page data,
 * so the server components show the new state. Errors come back as text.
 */
export function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run<T extends AnyResult>(action: () => Promise<T>, onSuccess?: (result: T) => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          onSuccess?.(result);
          router.refresh();
        } else {
          setError(result.error);
        }
      } catch {
        setError('Something went wrong. Try again.');
      }
    });
  }

  return { run, pending, error, setError };
}

export function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="mt-2 text-sm font-medium text-red-700 dark:text-red-400">
      {error}
    </p>
  );
}
