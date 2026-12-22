-- Remove STAFF accounts/memberships if any exist before narrowing MembershipRole enum
DELETE FROM "sessions" s
USING "cafeteria_memberships" cm
WHERE s."cafeteria_id" = cm."cafeteria_id"
  AND s."user_id" = cm."user_id"
  AND cm."role" = 'STAFF';

DELETE FROM "cafeteria_memberships"
WHERE "role" = 'STAFF';

ALTER TYPE "MembershipRole" RENAME TO "MembershipRole_old";

CREATE TYPE "MembershipRole" AS ENUM ('OWNER');

ALTER TABLE "cafeteria_memberships"
  ALTER COLUMN "role" TYPE "MembershipRole"
  USING "role"::text::"MembershipRole";

DROP TYPE "MembershipRole_old";
