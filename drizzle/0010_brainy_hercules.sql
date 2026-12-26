ALTER TABLE "profiles" ADD COLUMN "discovery_audience" text DEFAULT 'undecided' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "verification_reminder_dismissed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "verification_choice_made_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "identity_verification_status" text DEFAULT 'not_started' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "identity_verification_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "identity_verification_updated_at" timestamp with time zone;--> statement-breakpoint
-- Members verified before the explicit lifecycle column existed keep their verified status.
UPDATE "users" SET "identity_verification_status" = 'verified', "identity_verification_updated_at" = COALESCE("aadhaar_verified_at", "created_at") WHERE "aadhaar_verified_at" IS NOT NULL;