/*
  Warnings:

  - You are about to drop the `contract_meals` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `contracts` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `meal_records` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `meal_types` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `payments` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "BalanceTransactionType" AS ENUM ('CREDIT', 'DEBIT');

-- DropForeignKey
ALTER TABLE "contract_meals" DROP CONSTRAINT "contract_meals_contract_id_fkey";

-- DropForeignKey
ALTER TABLE "contract_meals" DROP CONSTRAINT "contract_meals_meal_type_id_fkey";

-- DropForeignKey
ALTER TABLE "contracts" DROP CONSTRAINT "contracts_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "contracts" DROP CONSTRAINT "contracts_created_by_fkey";

-- DropForeignKey
ALTER TABLE "contracts" DROP CONSTRAINT "contracts_student_id_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_contract_id_meal_type_id_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_contract_id_student_id_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_meal_type_id_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_served_by_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_student_id_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "meal_records" DROP CONSTRAINT "meal_records_voided_by_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_contract_id_cafeteria_id_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_received_by_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_refunded_by_fkey";

-- DropForeignKey
ALTER TABLE "payments" DROP CONSTRAINT "payments_updated_by_fkey";

-- DropIndex
DROP INDEX "students_full_name_trgm_idx";

-- AlterTable
ALTER TABLE "students" ADD COLUMN     "balance" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- DropTable
DROP TABLE "contract_meals";

-- DropTable
DROP TABLE "contracts";

-- DropTable
DROP TABLE "meal_records";

-- DropTable
DROP TABLE "meal_types";

-- DropTable
DROP TABLE "payments";

-- DropEnum
DROP TYPE "ContractStatus";

-- DropEnum
DROP TYPE "MealRecordStatus";

-- DropEnum
DROP TYPE "MealTypeCode";

-- DropEnum
DROP TYPE "PaymentMethod";

-- DropEnum
DROP TYPE "PaymentStatus";

-- CreateTable
CREATE TABLE "balance_transactions" (
    "id" UUID NOT NULL,
    "cafeteria_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "type" "BalanceTransactionType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "balance_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "balance_transactions_student_id_created_at_idx" ON "balance_transactions"("student_id", "created_at");

-- CreateIndex
CREATE INDEX "balance_transactions_cafeteria_id_created_at_idx" ON "balance_transactions"("cafeteria_id", "created_at");

-- AddForeignKey
ALTER TABLE "balance_transactions" ADD CONSTRAINT "balance_transactions_cafeteria_id_fkey" FOREIGN KEY ("cafeteria_id") REFERENCES "cafeterias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_transactions" ADD CONSTRAINT "balance_transactions_student_id_cafeteria_id_fkey" FOREIGN KEY ("student_id", "cafeteria_id") REFERENCES "students"("id", "cafeteria_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "balance_transactions" ADD CONSTRAINT "balance_transactions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
