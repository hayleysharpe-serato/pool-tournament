'use client';

import { useState } from 'react';
import { buttonClass } from '../ui';

/** Shows a new PIN once, with a copy button. The site stores only a hash, so it cannot show it again. */
export function PinNotice({ name, pin, onDone }: { name: string; pin: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const site = typeof window === 'undefined' ? '' : `${window.location.origin} `;
  const message = `Cue Point sign-in: ${site}Name: ${name}. PIN: ${pin}`;
  return (
    <div role="status" className="mt-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm dark:border-emerald-800 dark:bg-emerald-950">
      <p>
        PIN for <span className="font-semibold">{name}</span>:{' '}
        <span className="font-mono text-lg font-bold tracking-widest">{pin}</span>
      </p>
      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Send it to them now. It shows only once.</p>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          className={buttonClass.small}
          onClick={() => {
            navigator.clipboard?.writeText(message).then(() => setCopied(true), () => setCopied(false));
          }}
        >
          {copied ? 'Copied' : 'Copy message'}
        </button>
        <button type="button" className={buttonClass.small} onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
