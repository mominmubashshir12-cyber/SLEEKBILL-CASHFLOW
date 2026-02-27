const { PrismaClient } = require('@prisma/client');
const path = require('path');

// Use the production database path
const dbPath = path.join(process.env.APPDATA || process.env.HOME, 'HorizonCashflowManager', 'cashflow_new.db');
console.log('Database path:', dbPath);

const prisma = new PrismaClient({
    datasources: {
        db: {
            url: `file:${dbPath}`
        }
    }
});

async function createTables() {
    try {
        console.log('Creating Quotation tables...');

        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "Quotation" (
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
        `);
        console.log('✅ Quotation table created');

        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "QuotationItem" (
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
        `);
        console.log('✅ QuotationItem table created');

        await prisma.$executeRawUnsafe(`
            CREATE TABLE IF NOT EXISTS "SourcingOption" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "quotationItemId" INTEGER NOT NULL,
                "dealerName" TEXT NOT NULL,
                "dealerPrice" REAL NOT NULL,
                "priceType" TEXT NOT NULL,
                CONSTRAINT "SourcingOption_quotationItemId_fkey" FOREIGN KEY ("quotationItemId") REFERENCES "QuotationItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
            );
        `);
        console.log('✅ SourcingOption table created');

        console.log('✅ All tables created successfully!');
    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        await prisma.$disconnect();
    }
}

createTables();
