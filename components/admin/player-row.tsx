'use client';

import { useState } from 'react';
import { newPlayerPin, type ActionResult } from '@/app/actions';
import { Badge, buttonClass } from '../ui';
import { ErrorText, useAction } from '../use-action';
import { PinNotice } from './pin-notice';

type Panel = { kind: 'confirm-pin' } | { kind: 'confirm-remove' } | { kind: 'pin'; pin: string } | null;

/**
 * One player in the admin list. The name and buttons stay on one line.
 * A confirm prompt or a new PIN opens on its own line under the row.
 */
export function PlayerRow({
  playerId,
  name,
  pool,
  hasPin,
  remove,
  removeQuestion,
}: {
  playerId: string;
  name: string;
  pool: string | null;
  hasPin: boolean;
  /** Bound removePlayer action. Leave it out when players are fixed. */
  remove?: () => Promise<ActionResult>;
  removeQuestion: string;
}) {
  const { run, pending, error, setError } = useAction();
  const [panel, setPanel] = useState<Panel>(null);
  const [running, setRunning] = useState<'pin' | 'remove' | null>(null);

  const open = (next: Panel) => {
    setError(null);
    setPanel(next);
  };

  const createPin = () => {
    setRunning('pin');
    run(
      () => newPlayerPin(playerId),
      (r) => setPanel(r.ok ? { kind: 'pin', pin: r.pin } : null),
    );
  };

  const doRemove = () => {
    if (!remove) return;
    setRunning('remove');
    run(remove, () => setPanel(null));
  };

  const pinLabel = pending && running === 'pin' ? 'Creating…' : hasPin ? 'New PIN' : 'Create PIN';

  return (
    <li className="py-2">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="wrap-anywhere">{name}</span>
          {pool ? <span className="ml-2 text-xs whitespace-nowrap text-zinc-500">Pool {pool}</span> : null}
          {hasPin ? null : (
            <span className="ml-2 whitespace-nowrap">
              <Badge tone="amber">No PIN</Badge>
            </span>
          )}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className={buttonClass.small}
            disabled={pending}
            aria-expanded={panel?.kind === 'confirm-pin'}
            onClick={() => (hasPin ? open({ kind: 'confirm-pin' }) : createPin())}
          >
            {pinLabel}
          </button>
          {remove ? (
            <button
              type="button"
              className={buttonClass.small}
              disabled={pending}
              aria-expanded={panel?.kind === 'confirm-remove'}
              onClick={() => open({ kind: 'confirm-remove' })}
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {panel?.kind === 'confirm-pin' ? (
        <Confirm
          question={`New PIN for ${name}? The old PIN stops working and they are signed out.`}
          confirmLabel={pending ? 'Creating…' : 'New PIN'}
          pending={pending}
          onConfirm={createPin}
          onCancel={() => open(null)}
        />
      ) : null}
      {panel?.kind === 'confirm-remove' ? (
        <Confirm
          question={removeQuestion}
          confirmLabel={pending ? 'Removing…' : 'Remove'}
          pending={pending}
          onConfirm={doRemove}
          onCancel={() => open(null)}
        />
      ) : null}
      {panel?.kind === 'pin' ? <PinNotice name={name} pin={panel.pin} onDone={() => open(null)} /> : null}
      <ErrorText error={error} />
    </li>
  );
}

function Confirm({
  question,
  confirmLabel,
  pending,
  onConfirm,
  onCancel,
}: {
  question: string;
  confirmLabel: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
      <p className="mb-2 text-sm wrap-anywhere">{question}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass.small} disabled={pending} onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" className={buttonClass.small} disabled={pending} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}
