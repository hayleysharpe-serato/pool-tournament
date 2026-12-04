import { connection } from 'next/server';
import { isAdmin } from '@/lib/auth';
import { Nav } from './nav';

/** Server wrapper: decides whether the Admin link shows. */
export async function SiteNav() {
  await connection();
  return <Nav showAdmin={await isAdmin()} />;
}
