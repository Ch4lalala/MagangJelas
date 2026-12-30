ALTER TYPE "public"."profile_kind" ADD VALUE 'custom';--> statement-breakpoint
ALTER TABLE "profile_items" ADD COLUMN "section" text;