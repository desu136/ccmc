-- CreateEnum
CREATE TYPE "MembershipRole" AS ENUM ('OWNER', 'STAFF');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ContractStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUSPENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'MOBILE_MONEY', 'OTHER');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "MealRecordStatus" AS ENUM ('SERVED', 'VOIDED');

-- CreateEnum
CREATE TYPE "MealTypeCode" AS ENUM ('BREAKFAST', 'LUNCH', 'DINNER');

-- CreateTable
CREATE TABLE "cafeterias" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Addis_Ababa',
    "currency_code" CHAR(3) NOT NULL DEFAULT 'ETB',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "cafeterias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cafeteria_memberships" (
    "cafeteria_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "MembershipRole" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cafeteria_memberships_pkey" PRIMARY KEY ("cafeteria_id","user_id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "cafeteria_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" UUID NOT NULL,
    "cafeteria_id" UUID NOT NULL,
    "student_number" BIGSERIAL NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(32),
    "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contracts" (
    "id" UUID NOT NULL,
    "cafeteria_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "total_amount" DECIMAL(12,2) NOT NULL,
    "status" "ContractStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_types" (
    "id" INTEGER NOT NULL,
    "code" "MealTypeCode" NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "meal_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_meals" (
    "contract_id" UUID NOT NULL,
    "meal_type_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_meals_pkey" PRIMARY KEY ("contract_id","meal_type_id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "cafeteria_id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "reference" TEXT,
    "received_by" UUID,
    "paid_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "refunded_at" TIMESTAMPTZ(6),
    "refunded_by" UUID,
    "refund_reason" TEXT,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meal_records" (
    "id" UUID NOT NULL,
    "cafeteria_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "meal_type_id" INTEGER NOT NULL,
    "service_date" DATE NOT NULL,
    "served_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "served_by" UUID NOT NULL,
    "status" "MealRecordStatus" NOT NULL DEFAULT 'SERVED',
    "voided_at" TIMESTAMPTZ(6),
    "voided_by" UUID,
    "void_reason" TEXT,

    CONSTRAINT "meal_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "students_cafeteria_id_full_name_idx" ON "students"("cafeteria_id", "full_name");

-- CreateIndex
CREATE UNIQUE INDEX "students_cafeteria_id_student_number_key" ON "students"("cafeteria_id", "student_number");

-- CreateIndex
CREATE UNIQUE INDEX "students_id_cafeteria_id_key" ON "students"("id", "cafeteria_id");

-- CreateIndex
CREATE INDEX "contracts_student_id_start_date_end_date_idx" ON "contracts"("student_id", "start_date", "end_date");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_id_cafeteria_id_key" ON "contracts"("id", "cafeteria_id");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_id_student_id_cafeteria_id_key" ON "contracts"("id", "student_id", "cafeteria_id");

-- CreateIndex
CREATE UNIQUE INDEX "meal_types_code_key" ON "meal_types"("code");

-- CreateIndex
CREATE INDEX "payments_contract_id_status_idx" ON "payments"("contract_id", "status");

-- CreateIndex
CREATE INDEX "payments_cafeteria_id_contract_id_idx" ON "payments"("cafeteria_id", "contract_id");

-- CreateIndex
CREATE INDEX "meal_records_student_id_service_date_idx" ON "meal_records"("student_id", "service_date");

-- CreateIndex
CREATE INDEX "meal_records_service_date_meal_type_id_idx" ON "meal_records"("service_date", "meal_type_id");

-- CreateIndex
CREATE INDEX "meal_records_cafeteria_id_service_date_meal_type_id_idx" ON "meal_records"("cafeteria_id", "service_date", "meal_type_id");

-- AddForeignKey
ALTER TABLE "cafeteria_memberships" ADD CONSTRAINT "cafeteria_memberships_cafeteria_id_fkey" FOREIGN KEY ("cafeteria_id") REFERENCES "cafeterias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cafeteria_memberships" ADD CONSTRAINT "cafeteria_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_cafeteria_id_user_id_fkey" FOREIGN KEY ("cafeteria_id", "user_id") REFERENCES "cafeteria_memberships"("cafeteria_id", "user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_cafeteria_id_fkey" FOREIGN KEY ("cafeteria_id") REFERENCES "cafeterias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_cafeteria_id_fkey" FOREIGN KEY ("cafeteria_id") REFERENCES "cafeterias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_student_id_cafeteria_id_fkey" FOREIGN KEY ("student_id", "cafeteria_id") REFERENCES "students"("id", "cafeteria_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_meals" ADD CONSTRAINT "contract_meals_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_meals" ADD CONSTRAINT "contract_meals_meal_type_id_fkey" FOREIGN KEY ("meal_type_id") REFERENCES "meal_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_cafeteria_id_fkey" FOREIGN KEY ("cafeteria_id") REFERENCES "cafeterias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_contract_id_cafeteria_id_fkey" FOREIGN KEY ("contract_id", "cafeteria_id") REFERENCES "contracts"("id", "cafeteria_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_refunded_by_fkey" FOREIGN KEY ("refunded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_cafeteria_id_fkey" FOREIGN KEY ("cafeteria_id") REFERENCES "cafeterias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_student_id_cafeteria_id_fkey" FOREIGN KEY ("student_id", "cafeteria_id") REFERENCES "students"("id", "cafeteria_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_contract_id_student_id_cafeteria_id_fkey" FOREIGN KEY ("contract_id", "student_id", "cafeteria_id") REFERENCES "contracts"("id", "student_id", "cafeteria_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_meal_type_id_fkey" FOREIGN KEY ("meal_type_id") REFERENCES "meal_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_contract_id_meal_type_id_fkey" FOREIGN KEY ("contract_id", "meal_type_id") REFERENCES "contract_meals"("contract_id", "meal_type_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_served_by_fkey" FOREIGN KEY ("served_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_voided_by_fkey" FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Custom PostgreSQL extensions and constraints not expressible in Prisma schema
CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- Case-insensitive user email uniqueness
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" (LOWER("email"));

-- Non-empty student name & trigram GIN index for partial name search
ALTER TABLE "students" ADD CONSTRAINT "students_full_name_non_empty"
  CHECK (length(btrim("full_name")) > 0);

CREATE INDEX "students_full_name_trgm_idx"
  ON "students" USING gin ("full_name" gin_trgm_ops);

-- Contract validity checks and exclusion against overlapping ACTIVE contracts (inclusive dates)
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_valid_date_range"
  CHECK ("end_date" >= "start_date");

ALTER TABLE "contracts" ADD CONSTRAINT "contracts_positive_total_amount"
  CHECK ("total_amount" > 0);

ALTER TABLE "contracts" ADD CONSTRAINT "contracts_no_overlapping_active"
  EXCLUDE USING gist (
    "student_id" WITH =,
    daterange("start_date", "end_date", '[]') WITH &&
  )
  WHERE ("status" = 'ACTIVE');

-- Payment checks
ALTER TABLE "payments" ADD CONSTRAINT "payments_positive_amount"
  CHECK ("amount" > 0);

ALTER TABLE "payments" ADD CONSTRAINT "payments_refund_requires_reason"
  CHECK ("status" <> 'REFUNDED' OR ("refund_reason" IS NOT NULL AND length(btrim("refund_reason")) > 0));

-- Partial unique index preventing duplicate SERVED meals per student, meal type, and service date
CREATE UNIQUE INDEX "meal_records_one_served_per_day_key"
  ON "meal_records" ("student_id", "meal_type_id", "service_date")
  WHERE ("status" = 'SERVED');

-- Voided meal records must retain a non-empty reason
ALTER TABLE "meal_records" ADD CONSTRAINT "meal_records_void_requires_reason"
  CHECK ("status" <> 'VOIDED' OR ("void_reason" IS NOT NULL AND length(btrim("void_reason")) > 0));
