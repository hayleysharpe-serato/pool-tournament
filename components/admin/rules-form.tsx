'use client';

import { useState } from 'react';
import { updateSettings } from '@/app/actions';
import { buttonClass, inputClass } from '../ui';
import { ErrorText, useAction } from '../use-action';

/** Edits the Rules page text. Starts with the saved rules, or the default draft. */
export function RulesForm({ rules }: { rules: string }) {
  const { run, pending, error } = useAction();
  const [text, setText] = useState(rules);
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(false);
        run(() => updateSettings({ rules: text }), () => setSaved(true));
      }}
    >
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Rules page text</span>
        <textarea
          rows={16}
          className={`${inputClass} font-mono text-sm leading-relaxed`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setSaved(false);
          }}
        />
      </label>
      <p className="text-xs text-zinc-500">
        Formatting: <code># Heading</code>, <code>## Smaller heading</code>, <code>- bullet</code>,{' '}
        <code>**bold**</code>. Leave a blank line between paragraphs.
      </p>
      <div className="flex items-center gap-3">
        <button type="submit" className={buttonClass.primary} disabled={pending}>
          {pending ? 'Saving…' : 'Save rules'}
        </button>
        {saved ? <span className="text-sm">Saved. Players see it now.</span> : null}
      </div>
      <ErrorText error={error} />
    </form>
  );
}
