import 'server-only';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getState } from '@/lib/data';
import { getViewer, type Viewer } from '@/lib/player-auth';

/**
 * Reads the tournament at request time for a signed-in player or the admin.
 * Sends everyone else to /login. Never prerendered or cached, so results show at once.
 */
export async function loadState() {
  return (await loadStateWithViewer()).state;
}

export async function loadStateWithViewer() {
  await connection();
  const viewer = await getViewer();
  if (!viewer) redirect('/login');
  return { state: await getState(), viewer: viewer satisfies Viewer };
}

/** No sign-in check. Only for pages that check access themselves (the admin page). */
export async function loadStateUnchecked() {
  await connection();
  return getState();
}
