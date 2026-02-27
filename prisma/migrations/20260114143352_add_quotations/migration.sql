-- AlterTable
ALTER TABLE "User" ADD COLUMN "securityAnswer" TEXT;
ALTER TABLE "User" ADD COLUMN "securityQuestion" TEXT;

-- CreateTable
CREATE TABLE "RecurringTransaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "amount" REAL NOT NULL,
    "txTypeId" INTEGER NOT NULL,
    "personId" INTEGER,
    "categoryId" INTEGER,
    "note" TEXT,
    "frequency" TEXT NOT NULL,
    "nextRun" DATETIME NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "RecurringTransaction_txTypeId_fkey" FOREIGN KEY ("txTypeId") REFERENCES "TxType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "RecurringTransaction_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "RecurringTransaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "customerName" TEXT NOT NULL,
    "date" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "gstRate" REAL NOT NULL DEFAULT 18.0,
    "marginRate" REAL NOT NULL DEFAULT 10.0,
    "subTotal" REAL NOT NULL,
    "gstAmount" REAL NOT NULL,
    "marginAmount" REAL NOT NULL,
    "grandTotal" REAL NOT NULL,
    "createdById" INTEGER NOT NULL,
    "updatedById" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quotation_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuotationItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationId" INTEGER NOT NULL,
    "componentName" TEXT NOT NULL,
    "dealerName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "dealerPrice" REAL NOT NULL,
    "priceType" TEXT NOT NULL,
    "basePrice" REAL NOT NULL,
    "gstAmount" REAL NOT NULL,
    "marginAmount" REAL NOT NULL,
    "sellingPrice" REAL NOT NULL,
    "lineTotal" REAL NOT NULL,
    CONSTRAINT "QuotationItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SourcingOption" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationItemId" INTEGER NOT NULL,
    "dealerName" TEXT NOT NULL,
    "dealerPrice" REAL NOT NULL,
    "priceType" TEXT NOT NULL,
    CONSTRAINT "SourcingOption_quotationItemId_fkey" FOREIGN KEY ("quotationItemId") REFERENCES "QuotationItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
