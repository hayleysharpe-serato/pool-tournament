'use client';

import { useState } from 'react';
import { addPlayer } from '@/app/actions';
import { buttonClass, inputClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

export function AddPlayerForm() {
  const { run, pending, error } = useAction();
  const [name, setName] = useState('');
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (trimmed) run(() => addPlayer(trimmed), () => setName(''));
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
    </form>
  );
}
