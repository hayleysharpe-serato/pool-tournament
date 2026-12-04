ALTER TABLE "tournament" ALTER COLUMN "name" SET DEFAULT 'Cue Point';--> statement-breakpoint
ALTER TABLE "tournament" ADD COLUMN "rules" text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE "tournament" SET "name" = 'Cue Point' WHERE "name" = 'Pool Tournament';
