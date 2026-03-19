-- Remove unique constraint from Person.name to allow multiple persons with same name
-- This fixes the issue where creating a second client with the same contact name would fail

-- SQLite doesn't support dropping constraints directly, so we need to recreate the table
-- Backup existing data, recreate without unique constraint, restore data

ALTER TABLE "Person" RENAME TO "Person_old";

CREATE TABLE "Person" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "Person" ("id", "name", "createdAt")
SELECT "id", "name", "createdAt" FROM "Person_old";

DROP TABLE "Person_old";

-- Recreate indexes (if any)
CREATE INDEX "Person_client_idx" ON "Person"("id");
