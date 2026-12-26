BEGIN;

CREATE TABLE "departments" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL CHECK (btrim("name") <> '')
);
CREATE UNIQUE INDEX "departments_name_key" ON "departments" ("name");
CREATE UNIQUE INDEX "departments_lower_name_key" ON "departments" (lower("name"));

-- Keep the existing string contract. Pick one spelling per department, including
-- names referenced only by historical accounts, before installing the FK.
LOCK TABLE "users" IN SHARE ROW EXCLUSIVE MODE;
UPDATE "users"
SET "department" = NULLIF(btrim(regexp_replace("department", '[[:space:]]+', ' ', 'g')), '')
WHERE "department" IS DISTINCT FROM NULLIF(btrim(regexp_replace("department", '[[:space:]]+', ' ', 'g')), '');

INSERT INTO "departments" ("id", "name")
SELECT gen_random_uuid()::text, min("department")
FROM "users" WHERE "department" IS NOT NULL
GROUP BY lower("department");

UPDATE "users" u SET "department" = d."name"
FROM "departments" d
WHERE lower(u."department") = lower(d."name") AND u."department" <> d."name";

CREATE INDEX "users_department_idx" ON "users" ("department");
ALTER TABLE "users" ADD CONSTRAINT "users_department_fkey"
  FOREIGN KEY ("department") REFERENCES "departments" ("name")
  ON UPDATE CASCADE ON DELETE RESTRICT;
COMMIT;
