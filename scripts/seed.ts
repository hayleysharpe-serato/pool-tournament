// Add 13 test players. Uses the same database as the app (PGlite in .data/pglite, or Neon when DATABASE_URL is set).
// Run: npx tsx scripts/seed.ts
// Stop `next dev` first when you use PGlite: only one process can open .data/pglite at a time.
import { getDb } from '../lib/data/db';
import { players, tournament } from '../lib/data/schema';

const NAMES = [
  'Alex', 'Bea', 'Cam', 'Dani', 'Eli', 'Fran', 'Gus',
  'Hana', 'Ivo', 'Jo', 'Kit', 'Lou', 'Max',
];

async function main() {
  const db = await getDb();
  await db.insert(tournament).values({ id: 1 }).onConflictDoNothing();
  const existing = await db.select({ id: players.id }).from(players);
  if (existing.length > 0) {
    console.log(`There are already ${existing.length} players. Nothing added.`);
    return;
  }
  await db.insert(players).values(NAMES.map((name) => ({ name })));
  console.log(`Added ${NAMES.length} players.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
