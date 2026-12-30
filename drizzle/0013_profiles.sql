CREATE TYPE "public"."profile_kind" AS ENUM('target_role', 'skill', 'summary', 'education', 'experience', 'project', 'organization', 'language');--> statement-breakpoint
CREATE TABLE "profile_items" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "profile_items_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"kind" "profile_kind" NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"location" text,
	"url" text,
	"gpa" text,
	"start_month" date,
	"end_month" date,
	"is_current" boolean DEFAULT false NOT NULL,
	"bullets" text[] DEFAULT '{}' NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"contact" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profile_items" ADD CONSTRAINT "profile_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "profile_items_user_id_index" ON "profile_items" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "profile_items_choice_unique" ON "profile_items" USING btree ("user_id","kind",lower("title")) WHERE "profile_items"."kind" in ('target_role', 'skill');--> statement-breakpoint
CREATE UNIQUE INDEX "profile_items_summary_unique" ON "profile_items" USING btree ("user_id") WHERE "profile_items"."kind" = 'summary';