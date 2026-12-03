'use client';

import { useState } from 'react';
import { adminLogin } from '@/app/actions';
import { buttonClass, inputClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

export function LoginForm() {
  const { run, pending, error } = useAction();
  const [password, setPassword] = useState('');
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminLogin(password), () => setPassword(''));
      }}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Admin password</span>
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          className={inputClass}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button type="submit" className={buttonClass.primary} disabled={pending || password.length === 0}>
        {pending ? 'Checking…' : 'Sign in'}
      </button>
      <ErrorText error={error} />
    </form>
  );
}
