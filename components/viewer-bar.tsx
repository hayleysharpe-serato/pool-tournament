import { connection } from 'next/server';
import { playerLogout } from '@/app/actions';
import { getViewer } from '@/lib/player-auth';
import { ActionButton } from './action-button';

/** "Signed in as …" with a sign-out button. Nothing when nobody is signed in as a player. */
export async function ViewerBar() {
  await connection();
  const viewer = await getViewer();
  if (!viewer?.player) return null;
  return (
    <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-1 text-xs text-zinc-600 dark:text-zinc-400">
      <span>
        Signed in as <span className="font-semibold text-zinc-900 dark:text-zinc-100">{viewer.player.name}</span>
      </span>
      <ActionButton action={playerLogout} label="Sign out" pendingLabel="Signing out…" variant="small" />
    </div>
  );
}
