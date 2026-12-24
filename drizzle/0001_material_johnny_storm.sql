ALTER TABLE "users" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "analysis_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "analysis_provider" text;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "analysis_flags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "face_count" integer;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "nsfw_score" real;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "analysis_summary" text;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "analysis_meta" jsonb;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "analyzed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profile_preferences" ADD COLUMN "caste_preferences" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "caste" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "address_line" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "address_landmark" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "address_pincode" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "location_lat" real;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "location_lng" real;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "google_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatar_url" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_google_id_unique" ON "users" USING btree ("google_id");