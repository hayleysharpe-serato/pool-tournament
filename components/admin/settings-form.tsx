'use client';

import { useState } from 'react';
import { updateSettings } from '@/app/actions';
import type { RoundDates } from '@/lib/tournament/types';
import { buttonClass, inputClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

const DATE_FIELDS: { key: keyof RoundDates; label: string }[] = [
  { key: 'r1', label: 'Round 1' },
  { key: 'r2', label: 'Round 2' },
  { key: 'r3', label: 'Round 3' },
  { key: 'semis', label: 'Semi-finals' },
  { key: 'final', label: 'Final' },
];

export function SettingsForm({ name, dates }: { name: string; dates: RoundDates }) {
  const { run, pending, error } = useAction();
  const [values, setValues] = useState({ name, ...dates });
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        const nextDates: RoundDates = {
          r1: values.r1 || null,
          r2: values.r2 || null,
          r3: values.r3 || null,
          semis: values.semis || null,
          final: values.final || null,
        };
        run(() => updateSettings({ name: values.name.trim(), dates: nextDates }), () => setSaved(true));
      }}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Tournament name</span>
        <input
          className={inputClass}
          value={values.name}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
          required
        />
      </label>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">Target dates</legend>
        <div className="grid grid-cols-2 gap-2">
          {DATE_FIELDS.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">{f.label}</span>
              <input
                type="date"
                className={inputClass}
                value={values[f.key] ?? ''}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3">
        <button type="submit" className={buttonClass.primary} disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </button>
        {saved && !pending ? <span className="text-sm text-emerald-700 dark:text-emerald-400">Saved.</span> : null}
      </div>
      <ErrorText error={error} />
    </form>
  );
}
