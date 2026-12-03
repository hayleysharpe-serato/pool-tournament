import { sql } from 'drizzle-orm';
import { check, date, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Outcome, Phase, PoolId, ResultSnapshot, Stage } from '@/lib/tournament/types';

/** Single row. id is always 1. */
export const tournament = pgTable(
  'tournament',
  {
    id: integer('id').primaryKey().default(1),
    name: text('name').notNull().default('Pool Tournament'),
    phase: text('phase').$type<Phase>().notNull().default('setup'),
    r1Date: date('r1_date', { mode: 'string' }),
    r2Date: date('r2_date', { mode: 'string' }),
    r3Date: date('r3_date', { mode: 'string' }),
    semisDate: date('semis_date', { mode: 'string' }),
    finalDate: date('final_date', { mode: 'string' }),
  },
  (t) => [check('tournament_single_row', sql`${t.id} = 1`)],
);

export const players = pgTable('players', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  pool: text('pool').$type<PoolId>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const matches = pgTable('matches', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Insert order, the last sort key, so fixtures keep the order they were inserted in. */
  seq: integer('seq').generatedAlwaysAsIdentity(),
  stage: text('stage').$type<Stage>().notNull(),
  pool: text('pool').$type<PoolId>(),
  round: integer('round'),
  slot: integer('slot'),
  playerA: uuid('player_a')
    .notNull()
    .references(() => players.id),
  playerB: uuid('player_b')
    .notNull()
    .references(() => players.id),
  gamesA: integer('games_a'),
  gamesB: integer('games_b'),
  winnerId: uuid('winner_id').references(() => players.id),
  outcome: text('outcome').$type<Outcome>(),
  playedAt: timestamp('played_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tiebreaks = pgTable('tiebreaks', {
  pool: text('pool').$type<PoolId>().primaryKey(),
  winnerId: uuid('winner_id')
    .notNull()
    .references(() => players.id),
});

export const resultLog = pgTable('result_log', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Insert order, so entries with the same changed_at still sort newest first. */
  seq: integer('seq').generatedAlwaysAsIdentity(),
  matchId: uuid('match_id')
    .notNull()
    .references(() => matches.id, { onDelete: 'cascade' }),
  before: jsonb('before').$type<ResultSnapshot>().notNull(),
  after: jsonb('after').$type<ResultSnapshot>().notNull(),
  by: text('by').$type<'player' | 'admin'>().notNull(),
  changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
});

export const schema = { tournament, players, matches, tiebreaks, resultLog };
