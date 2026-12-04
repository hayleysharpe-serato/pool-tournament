'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { playerLogin } from '@/app/actions';
import { buttonClass, inputClass } from './ui';
import { ErrorText, useAction } from './use-action';

export function PlayerLoginForm() {
  const router = useRouter();
  const { run, pending, error } = useAction();
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => playerLogin({ name, pin }),
          () => router.replace('/'),
        );
      }}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Your name</span>
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="words"
          required
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">PIN</span>
        <input
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="current-password"
          required
          className={`${inputClass} font-mono tracking-widest`}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
        <span className="mt-1 block text-xs text-zinc-500">6 digits, from the organiser.</span>
      </label>
      <button
        type="submit"
        className={buttonClass.primary}
        disabled={pending || name.trim().length === 0 || pin.length !== 6}
      >
        {pending ? 'Checking…' : 'Sign in'}
      </button>
      <ErrorText error={error} />
    </form>
  );
}
