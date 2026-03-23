CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
--> statement-breakpoint
CREATE TYPE "public"."bill_status" AS ENUM('draft', 'pending', 'paid', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."inventory_tx_type" AS ENUM('in', 'out', 'adjust');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('Cash', 'WeChat', 'Alipay', 'Card', 'Debt');--> statement-breakpoint
CREATE TYPE "public"."pet_gender" AS ENUM('Male', 'Female', 'Unknown');--> statement-breakpoint
CREATE TYPE "public"."registration_status" AS ENUM('Waiting', 'Consulting', 'Pending_Payment', 'Completed', 'Cancelled');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('receptionist', 'vet', 'admin');--> statement-breakpoint
CREATE TYPE "public"."visit_type" AS ENUM('outpatient', 'emergency', 'vaccine');--> statement-breakpoint
CREATE TABLE "bill_line_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bill_id" uuid NOT NULL,
	"item_type" varchar(50) NOT NULL,
	"description" varchar(500) NOT NULL,
	"quantity" numeric(14, 4) DEFAULT '1' NOT NULL,
	"unit_price" numeric(12, 2) NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"ref_type" varchar(50),
	"ref_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid,
	"pet_id" uuid NOT NULL,
	"medical_record_id" uuid,
	"total_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" "bill_status" DEFAULT 'pending' NOT NULL,
	"payment_method" "payment_method",
	"paid_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "departments_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "drug_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drug_categories_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "drugs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid,
	"name" varchar(200) NOT NULL,
	"spec" varchar(200),
	"unit" varchar(50) NOT NULL,
	"cost_price" numeric(12, 4) DEFAULT '0' NOT NULL,
	"retail_price" numeric(12, 2) DEFAULT '0' NOT NULL,
	"stock_qty" numeric(14, 4) DEFAULT '0' NOT NULL,
	"alert_threshold" numeric(14, 4) DEFAULT '0' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "emr_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"chief_complaint" text,
	"present_illness" text,
	"physical_exam" text,
	"diagnosis" text,
	"treatment_plan" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"drug_id" uuid NOT NULL,
	"tx_type" "inventory_tx_type" NOT NULL,
	"qty_delta" numeric(14, 4) NOT NULL,
	"ref_type" varchar(50),
	"ref_id" uuid,
	"note" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medical_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid,
	"pet_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"template_id" uuid,
	"chief_complaint" text,
	"present_illness" text,
	"physical_exam" text,
	"diagnosis" text,
	"treatment_plan" text,
	"is_voided" boolean DEFAULT false NOT NULL,
	"void_reason" text,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owner_ar_balances" (
	"owner_id" uuid PRIMARY KEY NOT NULL,
	"balance_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "owners" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"phone" varchar(32) NOT NULL,
	"wechat_id" varchar(100),
	"address" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pet_allergies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pet_id" uuid NOT NULL,
	"label" varchar(200) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pet_allergies_pet_id_label_unique" UNIQUE("pet_id","label")
);
--> statement-breakpoint
CREATE TABLE "pets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid NOT NULL,
	"nickname" varchar(100) NOT NULL,
	"breed" varchar(100),
	"gender" "pet_gender" DEFAULT 'Unknown' NOT NULL,
	"birth_date" date,
	"age_note" varchar(50),
	"weight_kg" numeric(6, 2),
	"coat_color" varchar(80),
	"is_neutered" boolean,
	"photo_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prescription_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medical_record_id" uuid NOT NULL,
	"drug_id" uuid NOT NULL,
	"dosage" varchar(200) NOT NULL,
	"frequency" varchar(200) NOT NULL,
	"days" integer,
	"usage_text" text,
	"quantity" numeric(14, 4) NOT NULL,
	"unit_price" numeric(12, 2) NOT NULL,
	"line_total" numeric(12, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "record_service_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"medical_record_id" uuid NOT NULL,
	"service_id" uuid,
	"description" varchar(500) NOT NULL,
	"quantity" numeric(12, 4) DEFAULT '1' NOT NULL,
	"unit_price" numeric(12, 2) NOT NULL,
	"line_total" numeric(12, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pet_id" uuid NOT NULL,
	"doctor_id" uuid NOT NULL,
	"visit_type" "visit_type" NOT NULL,
	"queue_number" integer NOT NULL,
	"status" "registration_status" DEFAULT 'Waiting' NOT NULL,
	"queue_date" date DEFAULT CURRENT_DATE NOT NULL,
	"registered_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "registrations_doctor_id_queue_number_queue_date_unique" UNIQUE("doctor_id","queue_number","queue_date")
);
--> statement-breakpoint
CREATE TABLE "service_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" varchar(50),
	"name" varchar(200) NOT NULL,
	"category" varchar(100),
	"unit_price" numeric(12, 2) DEFAULT '0' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" varchar(100) NOT NULL,
	"role" "user_role" NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "bill_line_items" ADD CONSTRAINT "bill_line_items_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_pet_id_pets_id_fk" FOREIGN KEY ("pet_id") REFERENCES "public"."pets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_medical_record_id_medical_records_id_fk" FOREIGN KEY ("medical_record_id") REFERENCES "public"."medical_records"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bills" ADD CONSTRAINT "bills_created_by_staff_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."staff_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drugs" ADD CONSTRAINT "drugs_category_id_drug_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."drug_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "inventory_transactions_drug_id_drugs_id_fk" FOREIGN KEY ("drug_id") REFERENCES "public"."drugs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "inventory_transactions_created_by_staff_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."staff_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_pet_id_pets_id_fk" FOREIGN KEY ("pet_id") REFERENCES "public"."pets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_doctor_id_staff_users_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."staff_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_template_id_emr_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."emr_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_voided_by_staff_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."staff_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "owner_ar_balances" ADD CONSTRAINT "owner_ar_balances_owner_id_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pet_allergies" ADD CONSTRAINT "pet_allergies_pet_id_pets_id_fk" FOREIGN KEY ("pet_id") REFERENCES "public"."pets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pets" ADD CONSTRAINT "pets_owner_id_owners_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owners"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescription_lines" ADD CONSTRAINT "prescription_lines_medical_record_id_medical_records_id_fk" FOREIGN KEY ("medical_record_id") REFERENCES "public"."medical_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prescription_lines" ADD CONSTRAINT "prescription_lines_drug_id_drugs_id_fk" FOREIGN KEY ("drug_id") REFERENCES "public"."drugs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_service_lines" ADD CONSTRAINT "record_service_lines_medical_record_id_medical_records_id_fk" FOREIGN KEY ("medical_record_id") REFERENCES "public"."medical_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_service_lines" ADD CONSTRAINT "record_service_lines_service_id_service_catalog_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."service_catalog"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_pet_id_pets_id_fk" FOREIGN KEY ("pet_id") REFERENCES "public"."pets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_doctor_id_staff_users_id_fk" FOREIGN KEY ("doctor_id") REFERENCES "public"."staff_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_registered_by_staff_users_id_fk" FOREIGN KEY ("registered_by") REFERENCES "public"."staff_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_bill_lines_bill" ON "bill_line_items" USING btree ("bill_id");--> statement-breakpoint
CREATE INDEX "idx_bills_pet" ON "bills" USING btree ("pet_id");--> statement-breakpoint
CREATE INDEX "idx_bills_status" ON "bills" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_bills_pending" ON "bills" USING btree ("status") WHERE "bills"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "idx_drugs_name" ON "drugs" USING btree ("name");--> statement-breakpoint
CREATE INDEX "idx_drugs_stock_low" ON "drugs" USING btree ("stock_qty") WHERE "drugs"."is_active" = true;--> statement-breakpoint
CREATE INDEX "idx_inv_tx_drug" ON "inventory_transactions" USING btree ("drug_id");--> statement-breakpoint
CREATE INDEX "idx_inv_tx_created" ON "inventory_transactions" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_mr_pet_created" ON "medical_records" USING btree ("pet_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_mr_doctor" ON "medical_records" USING btree ("doctor_id");--> statement-breakpoint
CREATE INDEX "idx_owners_phone" ON "owners" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "idx_owners_phone_trgm" ON "owners" USING gin ("phone" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "idx_pet_allergies_pet" ON "pet_allergies" USING btree ("pet_id");--> statement-breakpoint
CREATE INDEX "idx_pets_owner" ON "pets" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "idx_pets_nickname" ON "pets" USING btree ("nickname");--> statement-breakpoint
CREATE INDEX "idx_rx_lines_mr" ON "prescription_lines" USING btree ("medical_record_id");--> statement-breakpoint
CREATE INDEX "idx_record_svc_mr" ON "record_service_lines" USING btree ("medical_record_id");--> statement-breakpoint
CREATE INDEX "idx_reg_pet" ON "registrations" USING btree ("pet_id");--> statement-breakpoint
CREATE INDEX "idx_reg_doctor_status" ON "registrations" USING btree ("doctor_id","status");--> statement-breakpoint
CREATE INDEX "idx_reg_status_waiting" ON "registrations" USING btree ("status") WHERE "registrations"."status" = 'Waiting';--> statement-breakpoint
CREATE INDEX "idx_service_catalog_active" ON "service_catalog" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_staff_users_role" ON "staff_users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "idx_staff_users_active" ON "staff_users" USING btree ("is_active") WHERE "staff_users"."is_active" = true;