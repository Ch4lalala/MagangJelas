CREATE TYPE "public"."application_status" AS ENUM('applied', 'interview', 'offer', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."interview_step" AS ENUM('online_test', 'interview_1', 'interview_2', 'interview_3');--> statement-breakpoint
CREATE TABLE "applications" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "applications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"job_id" integer NOT NULL,
	"job_snapshot" jsonb NOT NULL,
	"status" "application_status" DEFAULT 'applied' NOT NULL,
	"interview_step" "interview_step",
	"note" text,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "applications_userId_jobId_unique" UNIQUE("user_id","job_id")
);
--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE no action ON UPDATE no action;