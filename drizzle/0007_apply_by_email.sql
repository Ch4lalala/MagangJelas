ALTER TYPE "public"."apply_via" ADD VALUE 'email';--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "apply_email" text;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "apply_subject" text;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_email_has_destination" CHECK ("jobs"."apply_via"::text <> 'email' or ("jobs"."apply_email" is not null and "jobs"."apply_subject" is not null));