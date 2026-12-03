'use client';

import { useState } from 'react';
import type { ActionResult } from '@/app/actions';
import { buttonClass } from './ui';
import { ErrorText, useAction } from './use-action';

/**
 * A button that runs a bound server action.
 * With confirm, the first tap shows the question and a second button does the work.
 */
export function ActionButton({
  action,
  label,
  pendingLabel = 'Saving…',
  confirm,
  confirmLabel = 'Yes',
  variant = 'secondary',
}: {
  action: () => Promise<ActionResult>;
  label: string;
  pendingLabel?: string;
  confirm?: string;
  confirmLabel?: string;
  variant?: keyof typeof buttonClass;
}) {
  const { run, pending, error } = useAction();
  const [asking, setAsking] = useState(false);

  if (asking) {
    return (
      <div>
        <p className="mb-2 text-sm">{confirm}</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={buttonClass[variant === 'small' ? 'small' : variant === 'danger' ? 'danger' : 'primary']}
            disabled={pending}
            onClick={() => run(action, () => setAsking(false))}
          >
            {pending ? pendingLabel : confirmLabel}
          </button>
          <button type="button" className={buttonClass[variant === 'small' ? 'small' : 'secondary']} disabled={pending} onClick={() => setAsking(false)}>
            Cancel
          </button>
        </div>
        <ErrorText error={error} />
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        className={buttonClass[variant]}
        disabled={pending}
        onClick={() => (confirm ? setAsking(true) : run(action))}
      >
        {pending ? pendingLabel : label}
      </button>
      <ErrorText error={error} />
    </div>
  );
}
