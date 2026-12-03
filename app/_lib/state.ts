import 'server-only';
import { connection } from 'next/server';
import { getState } from '@/lib/data';

/** Reads the tournament at request time. Never prerendered or cached, so results show at once. */
export async function loadState() {
  await connection();
  return getState();
}
