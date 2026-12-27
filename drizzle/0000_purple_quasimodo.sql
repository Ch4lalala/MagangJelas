CREATE TYPE "public"."apply_via" AS ENUM('company', 'job_board');--> statement-breakpoint
CREATE TYPE "public"."company_status" AS ENUM('new', 'watched', 'blocked');--> statement-breakpoint
CREATE TYPE "public"."fetch_method" AS ENUM('greenhouse', 'lever', 'ashby', 'careers_page', 'manual');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('pending', 'published', 'rejected', 'hidden', 'removed');--> statement-breakpoint
CREATE TYPE "public"."language" AS ENUM('id', 'en');--> statement-breakpoint
CREATE TYPE "public"."manual_reason" AS ENUM('forbidden', 'unreadable');--> statement-breakpoint
CREATE TYPE "public"."pay_period" AS ENUM('hour', 'month', 'total');--> statement-breakpoint
CREATE TYPE "public"."report_reason" AS ENUM('asks_money', 'suspicious', 'wrong_info', 'closed', 'other');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('new', 'done');--> statement-breakpoint
CREATE TYPE "public"."role_group" AS ENUM('software_engineer', 'mobile', 'game', 'ai_ml', 'data', 'devops_cloud', 'cyber_security', 'ui_ux', 'qa', 'it_support', 'product');--> statement-breakpoint
CREATE TYPE "public"."work_mode" AS ENUM('wfo', 'hybrid', 'wfh_id', 'wfh_global', 'unknown');--> statement-breakpoint
CREATE TABLE "ai_usage" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "ai_usage_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"job_id" integer NOT NULL,
	"input_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"cost_usd" numeric NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companies" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "companies_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"logo_path" text,
	"description_id" text,
	"description_en" text,
	"website_url" text,
	"careers_url" text,
	"fetch_method" "fetch_method" DEFAULT 'manual' NOT NULL,
	"manual_reason" "manual_reason",
	"fetch_key" text,
	"failed_days" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp with time zone,
	"status" "company_status" DEFAULT 'new' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exchange_rates" (
	"currency" text PRIMARY KEY NOT NULL,
	"rate_to_idr" numeric NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "jobs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"company_id" integer NOT NULL,
	"title" text NOT NULL,
	"role_groups" "role_group"[] DEFAULT '{}' NOT NULL,
	"city" text,
	"work_mode" "work_mode" DEFAULT 'unknown' NOT NULL,
	"duration_min_months" integer,
	"duration_max_months" integer,
	"pay_min" integer,
	"pay_max" integer,
	"pay_currency" text,
	"pay_period" "pay_period",
	"source_language" "language" NOT NULL,
	"description_id" text,
	"description_en" text,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"source_name" text NOT NULL,
	"source_url" text NOT NULL,
	"source_job_id" text NOT NULL,
	"apply_url" text NOT NULL,
	"apply_via" "apply_via" NOT NULL,
	"status" "job_status" DEFAULT 'pending' NOT NULL,
	"reject_reason" text,
	"published_at" timestamp with time zone,
	"closes_at" date,
	"last_checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_by_admin_at" timestamp with time zone,
	"evidence" jsonb,
	"missing_since" timestamp with time zone,
	CONSTRAINT "jobs_slug_unique" UNIQUE("slug"),
	CONSTRAINT "jobs_sourceName_sourceJobId_unique" UNIQUE("source_name","source_job_id"),
	CONSTRAINT "jobs_rejected_has_reason" CHECK ("jobs"."status" <> 'rejected' or coalesce("jobs"."reject_reason", '') <> ''),
	CONSTRAINT "jobs_published_has_date" CHECK ("jobs"."status" <> 'published' or "jobs"."published_at" is not null),
	CONSTRAINT "jobs_pay_has_unit" CHECK (coalesce("jobs"."pay_min", "jobs"."pay_max") is null or ("jobs"."pay_currency" is not null and "jobs"."pay_period" is not null))
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reports_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"job_id" integer NOT NULL,
	"reason" "report_reason" NOT NULL,
	"note" text,
	"status" "report_status" DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE no action ON UPDATE no action;