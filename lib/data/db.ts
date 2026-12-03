// Database client. Neon (serverless Pool over WebSocket) when DATABASE_URL is set, PGlite otherwise.
// One instance per process, kept on globalThis so Next.js dev hot reloads reuse it.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { schema } from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const MIGRATIONS_FOLDER = path.join(process.cwd(), 'drizzle');
const PGLITE_DIR = path.join(process.cwd(), '.data', 'pglite');

const globalForDb = globalThis as unknown as { __poolTournamentDb?: Promise<Db> };

/**
 * Create a PGlite database and apply the migrations.
 * dataDir: a folder path, or undefined for in-memory (tests).
 */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  // PGlite creates the last folder only, not its parents.
  if (dataDir) await mkdir(path.dirname(dataDir), { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db as unknown as Db;
}

async function createNeonDb(url: string): Promise<Db> {
  const { Pool, neonConfig } = await import('@neondatabase/serverless');
  const { drizzle } = await import('drizzle-orm/neon-serverless');
  if (!neonConfig.webSocketConstructor) {
    if (typeof globalThis.WebSocket === 'undefined') {
      throw new Error('No global WebSocket. Neon transactions need Node.js 22 or later.');
    }
    neonConfig.webSocketConstructor = globalThis.WebSocket;
  }
  const pool = new Pool({ connectionString: url });
  return drizzle({ client: pool, schema }) as unknown as Db;
}

export function getDb(): Promise<Db> {
  if (!globalForDb.__poolTournamentDb) {
    const url = process.env.DATABASE_URL;
    const created = url ? createNeonDb(url) : createPgliteDb(PGLITE_DIR);
    // Do not cache a failed start, so the next request can try again.
    created.catch(() => {
      if (globalForDb.__poolTournamentDb === created) globalForDb.__poolTournamentDb = undefined;
    });
    globalForDb.__poolTournamentDb = created;
  }
  return globalForDb.__poolTournamentDb;
}

/** Tests only: use this database for every later getDb() call. */
export function setDbForTests(db: Db | undefined): void {
  globalForDb.__poolTournamentDb = db ? Promise.resolve(db) : undefined;
}
