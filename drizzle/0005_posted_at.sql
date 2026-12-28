ALTER TABLE "ai_usage" ADD COLUMN "is_initial_fill" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "posted_at" timestamp with time zone;--> statement-breakpoint
-- Sampai sekarang published_at berisi tanggal tayang di sumbernya
UPDATE "jobs" SET "posted_at" = "published_at";
