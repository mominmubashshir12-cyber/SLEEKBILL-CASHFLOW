#!/usr/bin/env node
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const appDataPath = 'C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';

function runQuery(db, sql) {
  return new Promise((resolve, reject) => {
    db.run(sql, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function getQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function allQuery(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

async function fixBackupDatabase() {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(appDataPath, async (err) => {
      if (err) {
        reject('Cannot open database: ' + err.message);
        return;
      }

      try {
        console.log('✓ Connected to AppData database\n');

        // Step 1: Check current tables
        console.log('📋 Current tables in database:');
        const tables = await allQuery(db, "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name");
        tables.forEach(t => console.log('  •', t.name));
        console.log();

        // Step 2: Check if Client table exists
        const clientExists = tables.some(t => t.name === 'Client');
        
        if (!clientExists) {
          console.log('❌ Client table MISSING - need to create schema\n');
          
          // Create the Client table and other missing tables
          console.log('🔨 Creating new schema tables...\n');
          
          // Client table
          await runQuery(db, `
            CREATE TABLE IF NOT EXISTS "Client" (
              "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
              "personId" INTEGER,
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
              "updatedAt" DATETIME NOT NULL,
              CONSTRAINT "Client_personId_key" UNIQUE("personId"),
              CONSTRAINT "Client_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person" ("id") ON DELETE SET NULL ON UPDATE CASCADE
            )
          `);
          console.log('  ✓ Created Client table');

          // Invoice table
          await runQuery(db, `
            CREATE TABLE IF NOT EXISTS "Invoice" (
              "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
              "clientId" INTEGER NOT NULL,
              "invoiceNo" TEXT UNIQUE NOT NULL,
              "invoiceDate" DATETIME NOT NULL,
              "dueDate" DATETIME,
              "amount" REAL NOT NULL,
              "gst" REAL NOT NULL DEFAULT 0,
              "discount" REAL NOT NULL DEFAULT 0,
              "notes" TEXT,
              "status" TEXT NOT NULL DEFAULT 'DRAFT',
              "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              "updatedAt" DATETIME NOT NULL,
              CONSTRAINT "Invoice_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
            )
          `);
          console.log('  ✓ Created Invoice table');

          // PurchaseBill table
          await runQuery(db, `
            CREATE TABLE IF NOT EXISTS "PurchaseBill" (
              "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
              "clientId" INTEGER NOT NULL,
              "billNo" TEXT UNIQUE NOT NULL,
              "billDate" DATETIME NOT NULL,
              "dueDate" DATETIME,
              "amount" REAL NOT NULL,
              "gst" REAL NOT NULL DEFAULT 0,
              "discount" REAL NOT NULL DEFAULT 0,
              "notes" TEXT,
              "status" TEXT NOT NULL DEFAULT 'DRAFT',
              "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
              "updatedAt" DATETIME NOT NULL,
              CONSTRAINT "PurchaseBill_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
            )
          `);
          console.log('  ✓ Created PurchaseBill table\n');
        } else {
          console.log('✓ Client table already exists\n');
        }

        // Step 3: Get persons and create clients
        console.log('👥 Processing Persons → Clients...');
        const persons = await allQuery(db, 'SELECT id, name FROM Person ORDER BY id');
        console.log(`   Found ${persons.length} persons\n`);

        let created = 0;
        let skipped = 0;

        for (const person of persons) {
          try {
            const existing = await getQuery(db, 'SELECT id FROM Client WHERE personId = ?', [person.id]);
            if (existing) {
              skipped++;
            } else {
              await runQuery(db, 
                'INSERT INTO Client (personId, companyName, type, billingType, isActive, updatedAt) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)',
                [person.id, person.name, 'CUSTOMER', 'GST', 1]
              );
              created++;
              if (created % 20 === 0) console.log(`   ✓ Created ${created} clients...`);
            }
          } catch (err) {
            console.log(`   ✗ Error for "${person.name}":`, err.message.slice(0, 40));
          }
        }

        console.log(`\n📊 Results:`);
        console.log(`   ✓ Created: ${created} new clients`);
        console.log(`   ⊘ Skipped: ${skipped} (already exist)\n`);

        // Final verification
        const finalClients = await getQuery(db, 'SELECT COUNT(*) as count FROM Client');
        console.log(`✅ Total Clients in database: ${finalClients.count}\n`);

        db.close();
        resolve();

      } catch (err) {
        console.error('❌ Error:', err);
        db.close();
        reject(err);
      }
    });
  });
}

fixBackupDatabase()
  .then(() => {
    console.log('🎉 Database migration complete!\n');
    process.exit(0);
  })
  .catch(err => {
    console.error('💥 Migration failed:', err);
    process.exit(1);
  });
