ALTER TABLE "profiles" ADD COLUMN "onboarding_completed_at" timestamp with time zone;--> statement-breakpoint
-- Existing profiles that already left the draft state were completed before this column existed.
UPDATE "profiles" SET "onboarding_completed_at" = COALESCE("approved_at", "updated_at", "created_at") WHERE "status" <> 'draft' AND "onboarding_completed_at" IS NULL;
