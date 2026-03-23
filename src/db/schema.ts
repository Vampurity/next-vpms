/**
 * Drizzle schema — mirrors db/schema.sql (VPMS MVP).
 * ORM 做的事：用 TypeScript 描述表结构，让查询/插入带类型；迁移由 drizzle-kit 生成 SQL。
 */
import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------
export const userRoleEnum = pgEnum("user_role", ["receptionist", "vet", "admin"]);
export const petGenderEnum = pgEnum("pet_gender", ["Male", "Female", "Unknown"]);
export const registrationStatusEnum = pgEnum("registration_status", [
  "Waiting",
  "Consulting",
  "Pending_Payment",
  "Completed",
  "Cancelled",
]);
export const visitTypeEnum = pgEnum("visit_type", ["outpatient", "emergency", "vaccine"]);
export const paymentMethodEnum = pgEnum("payment_method", [
  "Cash",
  "WeChat",
  "Alipay",
  "Card",
  "Debt",
]);
export const billStatusEnum = pgEnum("bill_status", ["draft", "pending", "paid", "cancelled"]);
export const inventoryTxTypeEnum = pgEnum("inventory_tx_type", ["in", "out", "adjust"]);

// ---------- staff_users ----------
export const staffUsers = pgTable(
  "staff_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    displayName: varchar("display_name", { length: 100 }).notNull(),
    role: userRoleEnum("role").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_staff_users_role").on(t.role),
    index("idx_staff_users_active")
      .on(t.isActive)
      .where(sql`${t.isActive} = true`),
  ]
);

// ---------- owners & pets ----------
export const owners = pgTable(
  "owners",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull(),
    phone: varchar("phone", { length: 32 }).notNull(),
    wechatId: varchar("wechat_id", { length: 100 }),
    address: text("address"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_owners_phone").on(t.phone),
    index("idx_owners_phone_trgm").using("gin", sql`${t.phone} gin_trgm_ops`),
  ]
);

export const pets = pgTable(
  "pets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => owners.id, { onDelete: "restrict" }),
    nickname: varchar("nickname", { length: 100 }).notNull(),
    breed: varchar("breed", { length: 100 }),
    gender: petGenderEnum("gender").notNull().default("Unknown"),
    birthDate: date("birth_date"),
    ageNote: varchar("age_note", { length: 50 }),
    weightKg: numeric("weight_kg", { precision: 6, scale: 2 }),
    coatColor: varchar("coat_color", { length: 80 }),
    isNeutered: boolean("is_neutered"),
    photoUrl: text("photo_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_pets_owner").on(t.ownerId),
    index("idx_pets_nickname").on(t.nickname),
  ]
);

export const petAllergies = pgTable(
  "pet_allergies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "cascade" }),
    label: varchar("label", { length: 200 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.petId, t.label),
    index("idx_pet_allergies_pet").on(t.petId),
  ]
);

// ---------- reference data ----------
export const departments = pgTable("departments", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const drugCategories = pgTable("drug_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const serviceCatalog = pgTable(
  "service_catalog",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: varchar("code", { length: 50 }),
    name: varchar("name", { length: 200 }).notNull(),
    category: varchar("category", { length: 100 }),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull().default("0"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_service_catalog_active").on(t.isActive)]
);

// ---------- drugs & inventory ----------
export const drugs = pgTable(
  "drugs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id").references(() => drugCategories.id, { onDelete: "set null" }),
    name: varchar("name", { length: 200 }).notNull(),
    spec: varchar("spec", { length: 200 }),
    unit: varchar("unit", { length: 50 }).notNull(),
    costPrice: numeric("cost_price", { precision: 12, scale: 4 }).notNull().default("0"),
    retailPrice: numeric("retail_price", { precision: 12, scale: 2 }).notNull().default("0"),
    stockQty: numeric("stock_qty", { precision: 14, scale: 4 }).notNull().default("0"),
    alertThreshold: numeric("alert_threshold", { precision: 14, scale: 4 }).notNull().default("0"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_drugs_name").on(t.name),
    index("idx_drugs_stock_low")
      .on(t.stockQty)
      .where(sql`${t.isActive} = true`),
  ]
);

export const inventoryTransactions = pgTable(
  "inventory_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    drugId: uuid("drug_id")
      .notNull()
      .references(() => drugs.id, { onDelete: "restrict" }),
    txType: inventoryTxTypeEnum("tx_type").notNull(),
    qtyDelta: numeric("qty_delta", { precision: 14, scale: 4 }).notNull(),
    refType: varchar("ref_type", { length: 50 }),
    refId: uuid("ref_id"),
    note: text("note"),
    createdBy: uuid("created_by").references(() => staffUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_inv_tx_drug").on(t.drugId),
    index("idx_inv_tx_created").on(t.createdAt),
  ]
);

// ---------- EMR templates ----------
export const emrTemplates = pgTable("emr_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 200 }).notNull(),
  chiefComplaint: text("chief_complaint"),
  presentIllness: text("present_illness"),
  physicalExam: text("physical_exam"),
  diagnosis: text("diagnosis"),
  treatmentPlan: text("treatment_plan"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- registrations ----------
export const registrations = pgTable(
  "registrations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "restrict" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => staffUsers.id, { onDelete: "restrict" }),
    departmentId: uuid("department_id").references(() => departments.id, { onDelete: "set null" }),
    visitType: visitTypeEnum("visit_type").notNull(),
    queueNumber: integer("queue_number").notNull(),
    status: registrationStatusEnum("status").notNull().default("Waiting"),
    queueDate: date("queue_date").notNull().default(sql`CURRENT_DATE`),
    registeredBy: uuid("registered_by").references(() => staffUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.doctorId, t.queueNumber, t.queueDate),
    index("idx_reg_pet").on(t.petId),
    index("idx_reg_department").on(t.departmentId),
    index("idx_reg_doctor_status").on(t.doctorId, t.status),
    index("idx_reg_status_waiting")
      .on(t.status)
      .where(sql`${t.status} = 'Waiting'`),
  ]
);

// ---------- medical records ----------
export const medicalRecords = pgTable(
  "medical_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id").references(() => registrations.id, {
      onDelete: "set null",
    }),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "restrict" }),
    doctorId: uuid("doctor_id")
      .notNull()
      .references(() => staffUsers.id, { onDelete: "restrict" }),
    templateId: uuid("template_id").references(() => emrTemplates.id, { onDelete: "set null" }),
    chiefComplaint: text("chief_complaint"),
    presentIllness: text("present_illness"),
    physicalExam: text("physical_exam"),
    diagnosis: text("diagnosis"),
    treatmentPlan: text("treatment_plan"),
    isVoided: boolean("is_voided").notNull().default(false),
    voidReason: text("void_reason"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedBy: uuid("voided_by").references(() => staffUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_mr_pet_created").on(t.petId, t.createdAt),
    index("idx_mr_doctor").on(t.doctorId),
  ]
);

export const prescriptionLines = pgTable(
  "prescription_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicalRecordId: uuid("medical_record_id")
      .notNull()
      .references(() => medicalRecords.id, { onDelete: "cascade" }),
    drugId: uuid("drug_id")
      .notNull()
      .references(() => drugs.id, { onDelete: "restrict" }),
    dosage: varchar("dosage", { length: 200 }).notNull(),
    frequency: varchar("frequency", { length: 200 }).notNull(),
    days: integer("days"),
    usageText: text("usage_text"),
    quantity: numeric("quantity", { precision: 14, scale: 4 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_rx_lines_mr").on(t.medicalRecordId)]
);

export const recordServiceLines = pgTable(
  "record_service_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    medicalRecordId: uuid("medical_record_id")
      .notNull()
      .references(() => medicalRecords.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").references(() => serviceCatalog.id, { onDelete: "set null" }),
    description: varchar("description", { length: 500 }).notNull(),
    quantity: numeric("quantity", { precision: 12, scale: 4 }).notNull().default("1"),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_record_svc_mr").on(t.medicalRecordId)]
);

// ---------- billing ----------
export const bills = pgTable(
  "bills",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    registrationId: uuid("registration_id").references(() => registrations.id, {
      onDelete: "set null",
    }),
    petId: uuid("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "restrict" }),
    medicalRecordId: uuid("medical_record_id").references(() => medicalRecords.id, {
      onDelete: "set null",
    }),
    totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull().default("0"),
    status: billStatusEnum("status").notNull().default("pending"),
    paymentMethod: paymentMethodEnum("payment_method"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => staffUsers.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_bills_pet").on(t.petId),
    index("idx_bills_status").on(t.status),
    index("idx_bills_pending")
      .on(t.status)
      .where(sql`${t.status} = 'pending'`),
  ]
);

export const billLineItems = pgTable(
  "bill_line_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    itemType: varchar("item_type", { length: 50 }).notNull(),
    description: varchar("description", { length: 500 }).notNull(),
    quantity: numeric("quantity", { precision: 14, scale: 4 }).notNull().default("1"),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    refType: varchar("ref_type", { length: 50 }),
    refId: uuid("ref_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_bill_lines_bill").on(t.billId)]
);

export const ownerArBalances = pgTable("owner_ar_balances", {
  ownerId: uuid("owner_id")
    .primaryKey()
    .references(() => owners.id, { onDelete: "cascade" }),
  balanceAmount: numeric("balance_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- Relations（可选，用于 relational query API）----------
export const ownersRelations = relations(owners, ({ many, one }) => ({
  pets: many(pets),
  arBalance: one(ownerArBalances),
}));

export const petsRelations = relations(pets, ({ one, many }) => ({
  owner: one(owners, { fields: [pets.ownerId], references: [owners.id] }),
  allergies: many(petAllergies),
  registrations: many(registrations),
  medicalRecords: many(medicalRecords),
}));

export const petAllergiesRelations = relations(petAllergies, ({ one }) => ({
  pet: one(pets, { fields: [petAllergies.petId], references: [pets.id] }),
}));

export const staffUsersRelations = relations(staffUsers, ({ many }) => ({
  registrationsAsDoctor: many(registrations),
}));

export const registrationsRelations = relations(registrations, ({ one, many }) => ({
  pet: one(pets, { fields: [registrations.petId], references: [pets.id] }),
  doctor: one(staffUsers, { fields: [registrations.doctorId], references: [staffUsers.id] }),
  department: one(departments, { fields: [registrations.departmentId], references: [departments.id] }),
  medicalRecords: many(medicalRecords),
}));

export const medicalRecordsRelations = relations(medicalRecords, ({ one, many }) => ({
  pet: one(pets, { fields: [medicalRecords.petId], references: [pets.id] }),
  doctor: one(staffUsers, { fields: [medicalRecords.doctorId], references: [staffUsers.id] }),
  prescriptionLines: many(prescriptionLines),
  serviceLines: many(recordServiceLines),
}));

export const drugsRelations = relations(drugs, ({ one, many }) => ({
  category: one(drugCategories, { fields: [drugs.categoryId], references: [drugCategories.id] }),
  prescriptionLines: many(prescriptionLines),
}));

export const billsRelations = relations(bills, ({ one, many }) => ({
  pet: one(pets, { fields: [bills.petId], references: [pets.id] }),
  lineItems: many(billLineItems),
}));
