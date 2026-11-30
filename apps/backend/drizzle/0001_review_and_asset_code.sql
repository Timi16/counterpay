ALTER TABLE "payments" ADD COLUMN "asset_code" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "reviewed_at" timestamp (3) with time zone;