#!/usr/bin/env node
/**
 * Add missing tables to the backup database in AppData
 */

const path = require('path');
const appDataPath = path.resolve(process.env.APPDATA, 'HorizonCashflowManager', 'cashflow_new.db');

async function addMissingTables() {
  try {
    const { PrismaClient } = require('@prisma/client');
    
    console.log('\n🔧 Adding missing tables to AppData database...\n');
    
    // Use raw SQL to create tables
    const prisma = new PrismaClient({ 
      datasources: {
        db: { url: `file:${appDataPath}` }
      }
    });

    const tableDefinitions = `
    -- Invoice table
    CREATE TABLE IF NOT EXISTS "Invoice" (
      "id" INTEGER PRIMARY KEY AUTOINCREMENT,
      "clientId" INTEGER NOT NULL,
      "invoiceNo" TEXT NOT NULL,
      "invoiceDate" DATETIME,
      "dueDate" DATETIME,
      "amount" REAL DEFAULT 0,
      "gst" REAL DEFAULT 0,
      "discount" REAL DEFAULT 0,
      "notes" TEXT,
      "status" TEXT DEFAULT 'DRAFT',
      "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY ("clientId") REFERENCES "Client" ("id")
    );

    -- PurchaseBill table
    CREATE TABLE IF NOT EXISTS "PurchaseBill" (
      "id" INTEGER PRIMARY KEY AUTOINCREMENT,
      "clientId" INTEGER NOT NULL,
      "billNo" TEXT NOT NULL,
      "billDate" DATETIME,
      "dueDate" DATETIME,  
      "amount" REAL DEFAULT 0,
      "gst" REAL DEFAULT 0,
      "discount" REAL DEFAULT 0,
      "notes" TEXT,
      "status" TEXT DEFAULT 'DRAFT',
      "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY ("clientId") REFERENCES "Client" ("id")
    );

    -- Payment table
    CREATE TABLE IF NOT EXISTS "Payment" (
      "id" INTEGER PRIMARY KEY AUTOINCREMENT,
      "clientId" INTEGER NOT NULL,
      "amount" REAL NOT NULL,
      "paymentDate" DATETIME,
      "method" TEXT,
      "reference" TEXT,
      "notes" TEXT,
      "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY ("clientId") REFERENCES "Client" ("id")
    );

    -- ImportLog table
    CREATE TABLE IF NOT EXISTS "ImportLog" (
      "id" INTEGER PRIMARY KEY AUTOINCREMENT,
      "fileName" TEXT,
      "recordsImported" INTEGER DEFAULT 0,
      "errors" INTEGER DEFAULT 0,
      "importedAt" DATETIME DEFAULT CURRENT_TIMESTAMP,
      "createdAt" DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    `;

    // Execute each CREATE TABLE statement
    for (const statement of tableDefinitions.split(';').filter(s => s.trim())) {
      try {
        await prisma.$executeRawUnsafe(statement);
      } catch (err) {
        if (!err.message.includes('already exists')) {
          console.log(`⚠️  ${err.message.slice(0, 60)}`);
        }
      }
    }

    console.log('✓ Tables created/verified\n');

    // Verify data
    const personCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM Person`;
    const clientCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM Client`;
    const txnCount = await prisma.$queryRaw`SELECT COUNT(*) as count FROM "Transaction"`;

    console.log('📊 Database Summary:');
    console.log(`   ✓ Persons: ${personCount[0].count}`);
    console.log(`   ✓ Clients: ${clientCount[0].count}`);
    console.log(`   ✓ Transactions: ${txnCount[0].count}\n`);

    await prisma.$disconnect();
    console.log('✅ Database ready!\n');
    process.exit(0);

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

addMissingTables();
