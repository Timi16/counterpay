CREATE TYPE "public"."payment_source" AS ENUM('rpc', 'horizon_diagnostic');--> statement-breakpoint
CREATE TYPE "public"."payment_verdict" AS ENUM('PENDING', 'VALID', 'VALID_OVERPAID', 'UNDERPAID', 'WRONG_ASSET', 'WRONG_RECIPIENT', 'TX_FAILED', 'LATE', 'SALE_CLOSED', 'BEFORE_SALE', 'DUPLICATE', 'UNMATCHED', 'NEEDS_REVIEW');--> statement-breakpoint
CREATE TYPE "public"."reconciliation_result" AS ENUM('matched', 'mismatch', 'not_found', 'unavailable');--> statement-breakpoint
CREATE TYPE "public"."sale_status" AS ENUM('pending', 'paid', 'expired', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "address_challenges" (
	"merchant_id" uuid NOT NULL,
	"address" text NOT NULL,
	"message" text NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	CONSTRAINT "address_challenges_merchant_address" UNIQUE("merchant_id","address")
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid,
	"sale_id" uuid,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp (3) with time zone,
	"refresh_token_expires_at" timestamp (3) with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "auth_sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth_users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth_verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "merchants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"default_address" text,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"default_expiry_minutes" integer DEFAULT 15 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchants_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid,
	"network" text NOT NULL,
	"event_id" text NOT NULL,
	"source" "payment_source" NOT NULL,
	"tx_hash" text NOT NULL,
	"operation_index" integer NOT NULL,
	"ledger" integer NOT NULL,
	"ledger_closed_at" timestamp (3) with time zone NOT NULL,
	"from_address" text NOT NULL,
	"to_address" text NOT NULL,
	"reference_source" text,
	"reference_value" text,
	"asset_contract" text,
	"amount_units" bigint NOT NULL,
	"verdict" "payment_verdict" DEFAULT 'PENDING' NOT NULL,
	"checks" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"first_seen_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"verified_at" timestamp (3) with time zone,
	CONSTRAINT "payments_event_unique" UNIQUE("network","event_id"),
	CONSTRAINT "payments_diagnostic_never_valid" CHECK ("payments"."source" = 'rpc' or "payments"."verdict" not in ('PENDING', 'VALID', 'VALID_OVERPAID'))
);
--> statement-breakpoint
CREATE TABLE "proven_addresses" (
	"address" text PRIMARY KEY NOT NULL,
	"merchant_id" uuid NOT NULL,
	"proven_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"receipt_number" text NOT NULL,
	"public_token" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"issued_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receipts_sale_id_unique" UNIQUE("sale_id"),
	CONSTRAINT "receipts_receipt_number_unique" UNIQUE("receipt_number"),
	CONSTRAINT "receipts_public_token_unique" UNIQUE("public_token")
);
--> statement-breakpoint
CREATE TABLE "reconciliation_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sale_id" uuid NOT NULL,
	"run_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"result" "reconciliation_result" NOT NULL,
	"differences" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid NOT NULL,
	"sale_code" text NOT NULL,
	"payment_ref" bigint NOT NULL,
	"checkout_token" text NOT NULL,
	"idempotency_key" text,
	"network" text NOT NULL,
	"amount_units" bigint NOT NULL,
	"asset_code" text NOT NULL,
	"asset_issuer" text NOT NULL,
	"asset_contract" text NOT NULL,
	"destination" text NOT NULL,
	"merchant_reference" text,
	"description" text,
	"status" "sale_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp (3) with time zone NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	"closed_at" timestamp (3) with time zone,
	"settled_payment_id" uuid,
	"settled_tx_hash" text,
	"received_units" bigint,
	"surplus_units" bigint,
	"paid_at" timestamp (3) with time zone,
	CONSTRAINT "sales_sale_code_unique" UNIQUE("sale_code"),
	CONSTRAINT "sales_payment_ref_unique" UNIQUE("payment_ref"),
	CONSTRAINT "sales_checkout_token_unique" UNIQUE("checkout_token"),
	CONSTRAINT "sales_settled_payment_id_unique" UNIQUE("settled_payment_id"),
	CONSTRAINT "sales_idempotency" UNIQUE("merchant_id","idempotency_key"),
	CONSTRAINT "sales_amount_positive" CHECK ("sales"."amount_units" > 0),
	CONSTRAINT "sales_reference_positive" CHECK ("sales"."payment_ref" > 0),
	CONSTRAINT "sales_expiry_after_creation" CHECK ("sales"."expires_at" > "sales"."created_at"),
	CONSTRAINT "sales_paid_has_evidence" CHECK (case when "sales"."status" = 'paid'
        then "sales"."settled_payment_id" is not null and "sales"."settled_tx_hash" is not null
          and "sales"."paid_at" is not null and "sales"."surplus_units" is not null
          and "sales"."received_units" is not null and "sales"."received_units" >= "sales"."amount_units"
          and "sales"."paid_at" <= "sales"."expires_at"
        else "sales"."settled_payment_id" is null and "sales"."settled_tx_hash" is null
          and "sales"."paid_at" is null and "sales"."received_units" is null
        end)
);
--> statement-breakpoint
CREATE TABLE "watcher_state" (
	"network" text PRIMARY KEY NOT NULL,
	"cursor" text NOT NULL,
	"processed_closed_at" timestamp (3) with time zone,
	"processed_ledger" integer NOT NULL,
	"halted_reason" text,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "address_challenges" ADD CONSTRAINT "address_challenges_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_accounts" ADD CONSTRAINT "auth_accounts_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merchants" ADD CONSTRAINT "merchants_user_id_auth_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proven_addresses" ADD CONSTRAINT "proven_addresses_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reconciliation_results" ADD CONSTRAINT "reconciliation_results_sale_id_sales_id_fk" FOREIGN KEY ("sale_id") REFERENCES "public"."sales"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_merchant_id_merchants_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_settled_payment_id_payments_id_fk" FOREIGN KEY ("settled_payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_sale_idx" ON "audit_log" USING btree ("sale_id","at");--> statement-breakpoint
CREATE INDEX "auth_accounts_user_idx" ON "auth_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_sessions_user_idx" ON "auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_verifications_identifier_idx" ON "auth_verifications" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "payments_sale_idx" ON "payments" USING btree ("sale_id");--> statement-breakpoint
CREATE INDEX "payments_hash_idx" ON "payments" USING btree ("tx_hash");--> statement-breakpoint
CREATE INDEX "payments_to_idx" ON "payments" USING btree ("to_address");--> statement-breakpoint
CREATE INDEX "payments_waiting_idx" ON "payments" USING btree ("next_attempt_at") WHERE "payments"."verdict" = 'PENDING';--> statement-breakpoint
CREATE INDEX "reconciliation_sale_idx" ON "reconciliation_results" USING btree ("sale_id","run_at");--> statement-breakpoint
CREATE UNIQUE INDEX "sales_settled_hash_unique" ON "sales" USING btree ("network","settled_tx_hash");--> statement-breakpoint
CREATE INDEX "sales_merchant_created_idx" ON "sales" USING btree ("merchant_id","created_at");--> statement-breakpoint
CREATE INDEX "sales_merchant_paid_idx" ON "sales" USING btree ("merchant_id","paid_at");--> statement-breakpoint
CREATE INDEX "sales_destination_idx" ON "sales" USING btree ("destination");--> statement-breakpoint
CREATE INDEX "sales_open_idx" ON "sales" USING btree ("expires_at") WHERE "sales"."status" = 'pending';--> statement-breakpoint
CREATE VIEW "public"."confirmed_sales" AS (select "sales"."id" as "sale_id", "sales"."merchant_id", "sales"."sale_code", "sales"."amount_units", "sales"."received_units", "sales"."surplus_units", "sales"."paid_at", "payments"."tx_hash" as "confirmed_tx_hash" from "sales" inner join "payments" on "payments"."id" = "sales"."settled_payment_id" where ("sales"."status" = 'paid' and "payments"."source" = 'rpc' and "payments"."verdict" in ('VALID', 'VALID_OVERPAID') and "payments"."tx_hash" = "sales"."settled_tx_hash"));