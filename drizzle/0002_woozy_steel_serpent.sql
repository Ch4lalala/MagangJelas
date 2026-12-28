ALTER TABLE "companies" RENAME COLUMN "description_id" TO "description";--> statement-breakpoint
ALTER TABLE "companies" DROP COLUMN "description_en";--> statement-breakpoint
ALTER TABLE "jobs" RENAME COLUMN "description_id" TO "description";--> statement-breakpoint
ALTER TABLE "jobs" RENAME COLUMN "description_en" TO "description_original";--> statement-breakpoint
-- Lowongan berbahasa Inggris yang belum diterjemahkan tampil dalam bahasa aslinya
UPDATE "jobs" SET "description" = "description_original", "description_original" = NULL
WHERE "source_language" = 'en' AND "description" IS NULL;--> statement-breakpoint
UPDATE "jobs" SET "description_original" = NULL WHERE "source_language" = 'id';--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "locale";
