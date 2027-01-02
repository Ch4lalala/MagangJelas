CREATE TYPE "public"."applicant" AS ENUM('student', 'fresh_graduate');--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "applicants" "applicant"[] DEFAULT '{}' NOT NULL;