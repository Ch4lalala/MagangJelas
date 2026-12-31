DROP TABLE "profiles";--> statement-breakpoint
-- Kedua indeks memakai jenis lama di syaratnya, jadi dilepas sebelum jenisnya diganti
DROP INDEX "profile_items_choice_unique";--> statement-breakpoint
DROP INDEX "profile_items_summary_unique";--> statement-breakpoint
DELETE FROM "profile_items" WHERE "kind" = 'target_role';--> statement-breakpoint
ALTER TABLE "profile_items" ALTER COLUMN "kind" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."profile_kind";--> statement-breakpoint
CREATE TYPE "public"."profile_kind" AS ENUM('skill', 'summary', 'education', 'experience', 'project', 'organization', 'language', 'custom');--> statement-breakpoint
ALTER TABLE "profile_items" ALTER COLUMN "kind" SET DATA TYPE "public"."profile_kind" USING "kind"::"public"."profile_kind";--> statement-breakpoint
CREATE UNIQUE INDEX "profile_items_choice_unique" ON "profile_items" USING btree ("user_id","kind",lower("title")) WHERE "profile_items"."kind" = 'skill';--> statement-breakpoint
CREATE UNIQUE INDEX "profile_items_summary_unique" ON "profile_items" USING btree ("user_id") WHERE "profile_items"."kind" = 'summary';
