'use client';

import { buttonClass } from '@/components/ui';

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">The page could not load. Try again in a moment.</p>
      <button type="button" className={buttonClass.primary} onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
