// Apply the SQL migrations in drizzle/ to the Neon database in DATABASE_URL.
// Run: DATABASE_URL=... npx tsx scripts/migrate.ts
// Uses Neon's HTTP driver, so it works on Node.js versions without a global WebSocket.
// PGlite needs no step: the app applies migrations on first use.
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set. PGlite applies migrations by itself, so there is nothing to do.');
    process.exit(1);
  }
  const db = drizzle({ client: neon(url) });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  console.log('Migrations applied.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
