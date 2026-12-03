'use client';

import { useState } from 'react';
import { resetTournament } from '@/app/actions';
import { buttonClass, inputClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

export function ResetForm() {
  const { run, pending, error } = useAction();
  const [text, setText] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => resetTournament(text), () => setText(''));
      }}
    >
      <p className="text-sm">
        This deletes all players, matches, play-offs and the result log, and goes back to set-up. The name and dates stay.
        You cannot undo it.
      </p>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Type RESET to confirm</span>
        <input className={inputClass} value={text} autoComplete="off" onChange={(e) => setText(e.target.value)} />
      </label>
      <button type="submit" className={buttonClass.danger} disabled={pending || text !== 'RESET'}>
        {pending ? 'Resetting…' : 'Reset tournament'}
      </button>
      <ErrorText error={error} />
    </form>
  );
}
