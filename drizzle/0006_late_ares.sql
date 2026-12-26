CREATE TABLE "biodata_share_tokens" (
	"id" text PRIMARY KEY NOT NULL,
	"profile_id" text NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "aadhaar_verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "biodata_share_tokens" ADD CONSTRAINT "biodata_share_tokens_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "biodata_share_token_unique" ON "biodata_share_tokens" USING btree ("token");--> statement-breakpoint
CREATE INDEX "biodata_share_profile_idx" ON "biodata_share_tokens" USING btree ("profile_id","created_at");