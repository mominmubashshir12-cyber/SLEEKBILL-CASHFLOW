

-- AlterTable
ALTER TABLE "ImportLog" ADD COLUMN "firmId" INTEGER DEFAULT 1;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "CustomerQuote";
PRAGMA foreign_keys=on;

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "CustomerQuoteItem";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Firm" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "businessName" TEXT,
    "gstin" TEXT,
    "pan" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "ifsc" TEXT,
    "upiId" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'INV-',
    "purchaseBillPrefix" TEXT NOT NULL DEFAULT 'PB-',
    "quotationPrefix" TEXT NOT NULL DEFAULT 'QT-',
    "challanPrefix" TEXT NOT NULL DEFAULT 'DC-',
    "creditNotePrefix" TEXT NOT NULL DEFAULT 'CN-',
    "debitNotePrefix" TEXT NOT NULL DEFAULT 'DN-',
    "invoiceTerms" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CreditNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "creditNoteNumber" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "clientId" INTEGER NOT NULL,
    "invoiceId" INTEGER,
    "firmId" INTEGER DEFAULT 1,
    "reason" TEXT,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CreditNote_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CreditNote_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CreditNote_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_CreditNote" ("clientId", "createdAt", "creditNoteNumber", "date", "id", "invoiceId", "reason", "status", "totalAmount", "updatedAt") SELECT "clientId", "createdAt", "creditNoteNumber", "date", "id", "invoiceId", "reason", "status", "totalAmount", "updatedAt" FROM "CreditNote";
DROP TABLE "CreditNote";
ALTER TABLE "new_CreditNote" RENAME TO "CreditNote";
CREATE UNIQUE INDEX "CreditNote_creditNoteNumber_key" ON "CreditNote"("creditNoteNumber");
CREATE TABLE "new_DayLedger" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME NOT NULL,
    "opening" REAL NOT NULL,
    "closing" REAL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false,
    "firmId" INTEGER DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DayLedger_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DayLedger" ("closing", "createdAt", "date", "id", "isClosed", "opening") SELECT "closing", "createdAt", "date", "id", "isClosed", "opening" FROM "DayLedger";
DROP TABLE "DayLedger";
ALTER TABLE "new_DayLedger" RENAME TO "DayLedger";
CREATE UNIQUE INDEX "DayLedger_date_key" ON "DayLedger"("date");
CREATE TABLE "new_DebitNote" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "debitNoteNumber" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "clientId" INTEGER NOT NULL,
    "purchaseBillId" INTEGER,
    "firmId" INTEGER DEFAULT 1,
    "reason" TEXT,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DebitNote_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DebitNote_purchaseBillId_fkey" FOREIGN KEY ("purchaseBillId") REFERENCES "PurchaseBill" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DebitNote_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DebitNote" ("clientId", "createdAt", "date", "debitNoteNumber", "id", "purchaseBillId", "reason", "status", "totalAmount", "updatedAt") SELECT "clientId", "createdAt", "date", "debitNoteNumber", "id", "purchaseBillId", "reason", "status", "totalAmount", "updatedAt" FROM "DebitNote";
DROP TABLE "DebitNote";
ALTER TABLE "new_DebitNote" RENAME TO "DebitNote";
CREATE UNIQUE INDEX "DebitNote_debitNoteNumber_key" ON "DebitNote"("debitNoteNumber");
CREATE TABLE "new_DeliveryChallan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "challanNumber" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "clientId" INTEGER NOT NULL,
    "firmId" INTEGER DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "convertedToInvoiceId" INTEGER,
    "notes" TEXT,
    "vehicleNo" TEXT,
    "transporterName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DeliveryChallan_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DeliveryChallan_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DeliveryChallan" ("challanNumber", "clientId", "convertedToInvoiceId", "createdAt", "date", "id", "notes", "status", "transporterName", "updatedAt", "vehicleNo") SELECT "challanNumber", "clientId", "convertedToInvoiceId", "createdAt", "date", "id", "notes", "status", "transporterName", "updatedAt", "vehicleNo" FROM "DeliveryChallan";
DROP TABLE "DeliveryChallan";
ALTER TABLE "new_DeliveryChallan" RENAME TO "DeliveryChallan";
CREATE UNIQUE INDEX "DeliveryChallan_challanNumber_key" ON "DeliveryChallan"("challanNumber");
CREATE TABLE "new_Invoice" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "invoiceNumber" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "dueDate" DATETIME,
    "clientId" INTEGER NOT NULL,
    "firmId" INTEGER DEFAULT 1,
    "subtotal" REAL NOT NULL DEFAULT 0,
    "discountAmount" REAL NOT NULL DEFAULT 0,
    "discountPercent" REAL NOT NULL DEFAULT 0,
    "taxableAmount" REAL NOT NULL DEFAULT 0,
    "cgstAmount" REAL NOT NULL DEFAULT 0,
    "sgstAmount" REAL NOT NULL DEFAULT 0,
    "igstAmount" REAL NOT NULL DEFAULT 0,
    "totalTax" REAL NOT NULL DEFAULT 0,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "roundOff" REAL NOT NULL DEFAULT 0,
    "grandTotal" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "amountPaid" REAL NOT NULL DEFAULT 0,
    "balanceDue" REAL NOT NULL DEFAULT 0,
    "notes" TEXT,
    "terms" TEXT,
    "placeOfSupply" TEXT,
    "transactionId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Invoice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Invoice_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Invoice" ("amountPaid", "balanceDue", "cgstAmount", "clientId", "createdAt", "date", "discountAmount", "discountPercent", "dueDate", "grandTotal", "id", "igstAmount", "invoiceNumber", "notes", "placeOfSupply", "roundOff", "sgstAmount", "status", "subtotal", "taxableAmount", "terms", "totalAmount", "totalTax", "transactionId", "updatedAt") SELECT "amountPaid", "balanceDue", "cgstAmount", "clientId", "createdAt", "date", "discountAmount", "discountPercent", "dueDate", "grandTotal", "id", "igstAmount", "invoiceNumber", "notes", "placeOfSupply", "roundOff", "sgstAmount", "status", "subtotal", "taxableAmount", "terms", "totalAmount", "totalTax", "transactionId", "updatedAt" FROM "Invoice";
DROP TABLE "Invoice";
ALTER TABLE "new_Invoice" RENAME TO "Invoice";
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");
CREATE INDEX "Invoice_date_idx" ON "Invoice"("date");
CREATE INDEX "Invoice_clientId_idx" ON "Invoice"("clientId");
CREATE INDEX "Invoice_status_idx" ON "Invoice"("status");
CREATE TABLE "new_Payment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "clientId" INTEGER NOT NULL,
    "invoiceId" INTEGER,
    "purchaseBillId" INTEGER,
    "firmId" INTEGER DEFAULT 1,
    "type" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'CASH',
    "reference" TEXT,
    "note" TEXT,
    "transactionId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_purchaseBillId_fkey" FOREIGN KEY ("purchaseBillId") REFERENCES "PurchaseBill" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Payment_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Payment" ("amount", "clientId", "createdAt", "date", "id", "invoiceId", "mode", "note", "purchaseBillId", "reference", "transactionId", "type", "updatedAt") SELECT "amount", "clientId", "createdAt", "date", "id", "invoiceId", "mode", "note", "purchaseBillId", "reference", "transactionId", "type", "updatedAt" FROM "Payment";
DROP TABLE "Payment";
ALTER TABLE "new_Payment" RENAME TO "Payment";
CREATE INDEX "Payment_clientId_idx" ON "Payment"("clientId");
CREATE INDEX "Payment_date_idx" ON "Payment"("date");
CREATE TABLE "new_PurchaseBill" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "billNumber" TEXT NOT NULL,
    "vendorBillNo" TEXT,
    "date" DATETIME NOT NULL,
    "dueDate" DATETIME,
    "clientId" INTEGER NOT NULL,
    "firmId" INTEGER DEFAULT 1,
    "subtotal" REAL NOT NULL DEFAULT 0,
    "discountAmount" REAL NOT NULL DEFAULT 0,
    "taxableAmount" REAL NOT NULL DEFAULT 0,
    "cgstAmount" REAL NOT NULL DEFAULT 0,
    "sgstAmount" REAL NOT NULL DEFAULT 0,
    "igstAmount" REAL NOT NULL DEFAULT 0,
    "totalTax" REAL NOT NULL DEFAULT 0,
    "totalAmount" REAL NOT NULL DEFAULT 0,
    "grandTotal" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "amountPaid" REAL NOT NULL DEFAULT 0,
    "balanceDue" REAL NOT NULL DEFAULT 0,
    "notes" TEXT,
    "transactionId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PurchaseBill_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "PurchaseBill_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_PurchaseBill" ("amountPaid", "balanceDue", "billNumber", "cgstAmount", "clientId", "createdAt", "date", "discountAmount", "dueDate", "grandTotal", "id", "igstAmount", "notes", "sgstAmount", "status", "subtotal", "taxableAmount", "totalAmount", "totalTax", "transactionId", "updatedAt", "vendorBillNo") SELECT "amountPaid", "balanceDue", "billNumber", "cgstAmount", "clientId", "createdAt", "date", "discountAmount", "dueDate", "grandTotal", "id", "igstAmount", "notes", "sgstAmount", "status", "subtotal", "taxableAmount", "totalAmount", "totalTax", "transactionId", "updatedAt", "vendorBillNo" FROM "PurchaseBill";
DROP TABLE "PurchaseBill";
ALTER TABLE "new_PurchaseBill" RENAME TO "PurchaseBill";
CREATE UNIQUE INDEX "PurchaseBill_billNumber_key" ON "PurchaseBill"("billNumber");
CREATE INDEX "PurchaseBill_date_idx" ON "PurchaseBill"("date");
CREATE INDEX "PurchaseBill_clientId_idx" ON "PurchaseBill"("clientId");
CREATE TABLE "new_Quotation" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "quotationNumber" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "validUntil" DATETIME,
    "clientId" INTEGER NOT NULL,
    "firmId" INTEGER DEFAULT 1,
    "subtotal" REAL NOT NULL DEFAULT 0,
    "totalTax" REAL NOT NULL DEFAULT 0,
    "grandTotal" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "convertedToInvoiceId" INTEGER,
    "notes" TEXT,
    "terms" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Quotation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Quotation_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Quotation" ("clientId", "convertedToInvoiceId", "createdAt", "date", "grandTotal", "id", "notes", "quotationNumber", "status", "subtotal", "terms", "totalTax", "updatedAt", "validUntil") SELECT "clientId", "convertedToInvoiceId", "createdAt", "date", "grandTotal", "id", "notes", "quotationNumber", "status", "subtotal", "terms", "totalTax", "updatedAt", "validUntil" FROM "Quotation";
DROP TABLE "Quotation";
ALTER TABLE "new_Quotation" RENAME TO "Quotation";
CREATE UNIQUE INDEX "Quotation_quotationNumber_key" ON "Quotation"("quotationNumber");
CREATE INDEX "Quotation_clientId_idx" ON "Quotation"("clientId");
CREATE TABLE "new_StockMovement" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "productId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" REAL NOT NULL,
    "reference" TEXT,
    "referenceId" INTEGER,
    "note" TEXT,
    "firmId" INTEGER DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StockMovement_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_StockMovement" ("createdAt", "id", "note", "productId", "quantity", "reference", "referenceId", "type") SELECT "createdAt", "id", "note", "productId", "quantity", "reference", "referenceId", "type" FROM "StockMovement";
DROP TABLE "StockMovement";
ALTER TABLE "new_StockMovement" RENAME TO "StockMovement";
CREATE INDEX "StockMovement_productId_idx" ON "StockMovement"("productId");
CREATE INDEX "StockMovement_createdAt_idx" ON "StockMovement"("createdAt");
CREATE TABLE "new_Transaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "date" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "signedAmount" REAL NOT NULL DEFAULT 0,
    "txTypeId" INTEGER NOT NULL,
    "personId" INTEGER,
    "categoryId" INTEGER,
    "userId" INTEGER NOT NULL DEFAULT 1,
    "firmId" INTEGER DEFAULT 1,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Transaction_txTypeId_fkey" FOREIGN KEY ("txTypeId") REFERENCES "TxType" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Transaction_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Transaction_firmId_fkey" FOREIGN KEY ("firmId") REFERENCES "Firm" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Transaction" ("amount", "categoryId", "createdAt", "date", "id", "note", "personId", "signedAmount", "txTypeId", "updatedAt", "userId") SELECT "amount", "categoryId", "createdAt", "date", "id", "note", "personId", "signedAmount", "txTypeId", "updatedAt", "userId" FROM "Transaction";
DROP TABLE "Transaction";
ALTER TABLE "new_Transaction" RENAME TO "Transaction";
CREATE INDEX "Transaction_date_idx" ON "Transaction"("date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Firm_name_key" ON "Firm"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Firm_code_key" ON "Firm"("code");

