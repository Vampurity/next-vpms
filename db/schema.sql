-- VPMS MVP — PostgreSQL schema（参考快照）
-- 日常以 Drizzle 为准：改 src/db/schema.ts 后运行 npm run db:generate，用 drizzle/ 下迁移同步库。
-- 本文件可用于对照或手工执行；与迁移不一致时以 Drizzle 生成为准。

BEGIN;

-- ---------- Extensions ----------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ---------- Enumerations ----------
CREATE TYPE user_role AS ENUM ('receptionist', 'vet', 'admin');
CREATE TYPE pet_gender AS ENUM ('Male', 'Female', 'Unknown');
CREATE TYPE registration_status AS ENUM (
  'Waiting',
  'Consulting',
  'Pending_Payment',
  'Completed',
  'Cancelled'
);
CREATE TYPE visit_type AS ENUM ('outpatient', 'emergency', 'vaccine');
CREATE TYPE payment_method AS ENUM ('Cash', 'WeChat', 'Alipay', 'Card', 'Debt');
CREATE TYPE bill_status AS ENUM ('draft', 'pending', 'paid', 'cancelled');
CREATE TYPE inventory_tx_type AS ENUM ('in', 'out', 'adjust');

-- ---------- Staff / auth ----------
CREATE TABLE staff_users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name  VARCHAR(100) NOT NULL,
  role          user_role NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_staff_users_role ON staff_users (role);
CREATE INDEX idx_staff_users_active ON staff_users (is_active) WHERE is_active;

-- ---------- CRM: owners & pets ----------
CREATE TABLE owners (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL,
  phone       VARCHAR(32) NOT NULL,
  wechat_id   VARCHAR(100),
  address     TEXT,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_owners_phone ON owners (phone);
CREATE INDEX idx_owners_phone_trgm ON owners USING gin (phone gin_trgm_ops);

CREATE TABLE pets (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     UUID NOT NULL REFERENCES owners (id) ON DELETE RESTRICT,
  nickname     VARCHAR(100) NOT NULL,
  breed        VARCHAR(100),
  gender       pet_gender NOT NULL DEFAULT 'Unknown',
  birth_date   DATE,
  age_note     VARCHAR(50),
  weight_kg    NUMERIC(6, 2),
  coat_color   VARCHAR(80),
  is_neutered  BOOLEAN,
  photo_url    TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_pets_owner ON pets (owner_id);
CREATE INDEX idx_pets_nickname ON pets (nickname);

CREATE TABLE pet_allergies (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id     UUID NOT NULL REFERENCES pets (id) ON DELETE CASCADE,
  label      VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (pet_id, label)
);

CREATE INDEX idx_pet_allergies_pet ON pet_allergies (pet_id);

-- ---------- Admin: reference data ----------
CREATE TABLE departments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL UNIQUE,
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE drug_categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL UNIQUE,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE service_catalog (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code         VARCHAR(50),
  name         VARCHAR(200) NOT NULL,
  category     VARCHAR(100),
  unit_price   NUMERIC(12, 2) NOT NULL DEFAULT 0,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_service_catalog_active ON service_catalog (is_active);

-- ---------- Inventory: drug dictionary ----------
CREATE TABLE drugs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id     UUID REFERENCES drug_categories (id) ON DELETE SET NULL,
  name            VARCHAR(200) NOT NULL,
  spec            VARCHAR(200),
  unit            VARCHAR(50) NOT NULL,
  cost_price      NUMERIC(12, 4) NOT NULL DEFAULT 0,
  retail_price    NUMERIC(12, 2) NOT NULL DEFAULT 0,
  stock_qty       NUMERIC(14, 4) NOT NULL DEFAULT 0,
  alert_threshold NUMERIC(14, 4) NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_drugs_name ON drugs (name);
CREATE INDEX idx_drugs_stock_low ON drugs (stock_qty) WHERE is_active;

CREATE TABLE inventory_transactions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  drug_id     UUID NOT NULL REFERENCES drugs (id) ON DELETE RESTRICT,
  tx_type     inventory_tx_type NOT NULL,
  qty_delta   NUMERIC(14, 4) NOT NULL,
  ref_type    VARCHAR(50),
  ref_id      UUID,
  note        TEXT,
  created_by  UUID REFERENCES staff_users (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_inv_tx_drug ON inventory_transactions (drug_id);
CREATE INDEX idx_inv_tx_created ON inventory_transactions (created_at DESC);

-- ---------- EMR: templates ----------
CREATE TABLE emr_templates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(200) NOT NULL,
  chief_complaint TEXT,
  present_illness TEXT,
  physical_exam   TEXT,
  diagnosis       TEXT,
  treatment_plan  TEXT,
  sort_order      INT NOT NULL DEFAULT 0,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Registration ----------
CREATE TABLE registrations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id        UUID NOT NULL REFERENCES pets (id) ON DELETE RESTRICT,
  doctor_id     UUID NOT NULL REFERENCES staff_users (id) ON DELETE RESTRICT,
  department_id UUID REFERENCES departments (id) ON DELETE SET NULL,
  visit_type    visit_type NOT NULL,
  queue_number  INT NOT NULL,
  status        registration_status NOT NULL DEFAULT 'Waiting',
  queue_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  registered_by UUID REFERENCES staff_users (id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, queue_number, queue_date)
);

CREATE INDEX idx_reg_pet ON registrations (pet_id);
CREATE INDEX idx_reg_department ON registrations (department_id);
CREATE INDEX idx_reg_doctor_status ON registrations (doctor_id, status);
CREATE INDEX idx_reg_status_waiting ON registrations (status) WHERE status = 'Waiting';

-- ---------- Medical records ----------
CREATE TABLE medical_records (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id  UUID REFERENCES registrations (id) ON DELETE SET NULL,
  pet_id           UUID NOT NULL REFERENCES pets (id) ON DELETE RESTRICT,
  doctor_id        UUID NOT NULL REFERENCES staff_users (id) ON DELETE RESTRICT,
  template_id      UUID REFERENCES emr_templates (id) ON DELETE SET NULL,
  chief_complaint  TEXT,
  present_illness  TEXT,
  physical_exam    TEXT,
  diagnosis        TEXT,
  treatment_plan   TEXT,
  is_voided        BOOLEAN NOT NULL DEFAULT FALSE,
  void_reason      TEXT,
  voided_at        TIMESTAMPTZ,
  voided_by        UUID REFERENCES staff_users (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_mr_pet_created ON medical_records (pet_id, created_at DESC);
CREATE INDEX idx_mr_doctor ON medical_records (doctor_id);

CREATE TABLE prescription_lines (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id UUID NOT NULL REFERENCES medical_records (id) ON DELETE CASCADE,
  drug_id          UUID NOT NULL REFERENCES drugs (id) ON DELETE RESTRICT,
  dosage           VARCHAR(200) NOT NULL,
  frequency        VARCHAR(200) NOT NULL,
  days             INT,
  usage_text       TEXT,
  quantity         NUMERIC(14, 4) NOT NULL,
  unit_price       NUMERIC(12, 2) NOT NULL,
  line_total       NUMERIC(12, 2) NOT NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_rx_lines_mr ON prescription_lines (medical_record_id);

CREATE TABLE record_service_lines (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id UUID NOT NULL REFERENCES medical_records (id) ON DELETE CASCADE,
  service_id        UUID REFERENCES service_catalog (id) ON DELETE SET NULL,
  description       VARCHAR(500) NOT NULL,
  quantity          NUMERIC(12, 4) NOT NULL DEFAULT 1,
  unit_price        NUMERIC(12, 2) NOT NULL,
  line_total        NUMERIC(12, 2) NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_record_svc_mr ON record_service_lines (medical_record_id);

-- ---------- Billing ----------
CREATE TABLE bills (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id  UUID REFERENCES registrations (id) ON DELETE SET NULL,
  pet_id           UUID NOT NULL REFERENCES pets (id) ON DELETE RESTRICT,
  medical_record_id UUID REFERENCES medical_records (id) ON DELETE SET NULL,
  total_amount     NUMERIC(14, 2) NOT NULL DEFAULT 0,
  status           bill_status NOT NULL DEFAULT 'pending',
  payment_method   payment_method,
  paid_at          TIMESTAMPTZ,
  created_by       UUID REFERENCES staff_users (id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bills_pet ON bills (pet_id);
CREATE INDEX idx_bills_status ON bills (status);
CREATE INDEX idx_bills_pending ON bills (status) WHERE status = 'pending';

CREATE TABLE bill_line_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id     UUID NOT NULL REFERENCES bills (id) ON DELETE CASCADE,
  item_type   VARCHAR(50) NOT NULL,
  description VARCHAR(500) NOT NULL,
  quantity    NUMERIC(14, 4) NOT NULL DEFAULT 1,
  unit_price  NUMERIC(12, 2) NOT NULL,
  amount      NUMERIC(12, 2) NOT NULL,
  ref_type    VARCHAR(50),
  ref_id      UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bill_lines_bill ON bill_line_items (bill_id);

-- ---------- Optional: accounts receivable / debt flag on owner ----------
CREATE TABLE owner_ar_balances (
  owner_id       UUID PRIMARY KEY REFERENCES owners (id) ON DELETE CASCADE,
  balance_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
