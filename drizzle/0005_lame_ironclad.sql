ALTER TABLE "locations" ADD COLUMN "aliases" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "municipality" text;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "center_lat" real;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "center_lng" real;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "boundary_geojson" jsonb;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "service_eligible" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "current_state" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "current_country" text DEFAULT 'India' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "current_district" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "current_neighbourhood" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "current_postal_code" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "location_confirmed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "hometown_city" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "hometown_state" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "hometown_country" text DEFAULT 'India' NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "settlement_intention" text DEFAULT 'yes_definitely' NOT NULL;