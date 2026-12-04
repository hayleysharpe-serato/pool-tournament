import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { PageSkeleton } from '@/components/page-skeleton';
import { PlayerLoginForm } from '@/components/player-login-form';
import { Card, PageHeader, TextLink } from '@/components/ui';
import { getViewer } from '@/lib/player-auth';

export const metadata: Metadata = { title: 'Sign in' };

async function LoginContent() {
  await connection();
  if (await getViewer()) redirect('/');
  return (
    <div className="mx-auto max-w-sm">
      <PageHeader title="Sign in">The tournament site is for players. Sign in with your name and PIN.</PageHeader>
      <Card>
        <PlayerLoginForm />
      </Card>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        No PIN, or forgot it? Ask the organiser for a new one.
      </p>
      <div className="mt-6">
        <TextLink href="/admin">Organiser sign-in</TextLink>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LoginContent />
    </Suspense>
  );
}
