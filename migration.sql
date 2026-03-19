CREATE TABLE IF NOT EXISTS "Client" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "personId" INTEGER UNIQUE,
  "companyName" TEXT,
  "gstin" TEXT,
  "pan" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "address" TEXT,
  "city" TEXT,
  "state" TEXT,
  "pincode" TEXT,
  "billingType" TEXT NOT NULL DEFAULT 'GST',
  "type" TEXT NOT NULL DEFAULT 'CUSTOMER',
  "isActive" BOOLEAN NOT NULL DEFAULT 1,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

INSERT OR IGNORE INTO Client (personId, companyName, type, billingType, isActive, updatedAt)
SELECT id, name, 'CUSTOMER', 'GST', 1, CURRENT_TIMESTAMP FROM Person;
