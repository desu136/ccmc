-- Add optional phone number field to users for Owner Profile management
ALTER TABLE "users" ADD COLUMN "phone" VARCHAR(32);
