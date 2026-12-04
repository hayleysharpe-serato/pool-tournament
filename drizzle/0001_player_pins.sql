ALTER TABLE "players" ADD COLUMN "pin_hash" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "pin_failures" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "pin_locked_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "session_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "result_log" ADD COLUMN "by_player_id" uuid;--> statement-breakpoint
ALTER TABLE "result_log" ADD CONSTRAINT "result_log_by_player_id_players_id_fk" FOREIGN KEY ("by_player_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;