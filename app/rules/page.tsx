import type { Metadata } from 'next';
import { Suspense } from 'react';
import { loadState } from '@/app/_lib/state';
import { DEFAULT_RULES } from '@/components/default-rules';
import { PageSkeleton } from '@/components/page-skeleton';
import { RulesText } from '@/components/rules-text';
import { Card } from '@/components/ui';

export const metadata: Metadata = { title: 'Rules' };

async function RulesContent() {
  const state = await loadState();
  return (
    <Card>
      <RulesText source={state.settings.rules || DEFAULT_RULES} />
    </Card>
  );
}

export default function RulesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RulesContent />
    </Suspense>
  );
}
