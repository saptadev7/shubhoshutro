ALTER TABLE "profiles" ADD COLUMN "gotra" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "rashi" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "nakshatra" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "manglik_status" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "birth_time" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "birth_place" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "horoscope_visible" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "notification_prefs" jsonb DEFAULT '{"inApp":true,"email":false,"push":false,"hideLockScreenDetails":true}'::jsonb NOT NULL;