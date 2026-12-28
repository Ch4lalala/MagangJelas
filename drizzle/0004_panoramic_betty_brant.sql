CREATE TYPE "public"."daily_service" AS ENUM('web_search', 'linkedin');--> statement-breakpoint
CREATE TYPE "public"."found_via" AS ENUM('careers_page', 'web_search', 'linkedin');--> statement-breakpoint
CREATE TABLE "daily_usage" (
	"day" date NOT NULL,
	"service" "daily_service" NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "daily_usage_day_service_pk" PRIMARY KEY("day","service")
);
--> statement-breakpoint
CREATE TABLE "skipped_postings" (
	"source" text PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_usage" ALTER COLUMN "job_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "last_failed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "found_via" "found_via";--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "needs_official_search" boolean DEFAULT false NOT NULL;