'use client';

import { useState } from 'react';
import { addPlayer } from '@/app/actions';
import { buttonClass, inputClass } from '../ui';
import { ErrorText, useAction } from '../use-action';
import { PinNotice } from './pin-notice';

export function AddPlayerForm() {
  const { run, pending, error } = useAction();
  const [name, setName] = useState('');
  const [added, setAdded] = useState<{ name: string; pin: string } | null>(null);
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        run(
          () => addPlayer(trimmed),
          (r) => {
            if (r.ok) setAdded({ name: trimmed, pin: r.pin });
            setName('');
          },
        );
      }}
    >
      <label htmlFor="new-player" className="mb-1 block text-sm font-medium">
        Add a player
      </label>
      <div className="flex gap-2">
        <input
          id="new-player"
          name="name"
          autoComplete="off"
          placeholder="Name"
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className={buttonClass.primary} disabled={pending || name.trim().length === 0}>
          {pending ? 'Adding…' : 'Add'}
        </button>
      </div>
      <ErrorText error={error} />
      {added ? <PinNotice name={added.name} pin={added.pin} onDone={() => setAdded(null)} /> : null}
    </form>
  );
}
