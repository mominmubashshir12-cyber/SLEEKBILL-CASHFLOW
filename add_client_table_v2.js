#!/usr/bin/env node
/**
 * Script to add Client table to backup database 
 * Since backup has OLD schema (Person/Transaction only)
 * We add Client table + populate from Person
 */

const fs = require('fs');
const path = require('path');
const sqlite3 = require('better-sqlite3');

const appDataPath = path.resolve(process.env.APPDATA, 'HorizonCashflowManager', 'cashflow_new.db');

console.log('\n=== Adding Client Table to Backup Database ===\n');
console.log('Database:', appDataPath, '\n');

try {
  const db = sqlite3(appDataPath);
  
  console.log('1. Creating Client table...');
  db.exec(`
    CREATE TABLE IF NOT EXISTS Client (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      personId INTEGER UNIQUE,
      companyName TEXT,
      gstin TEXT,
      pan TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      pincode TEXT,
      billingType TEXT DEFAULT 'GST',
      type TEXT DEFAULT 'CUSTOMER',
      isActive BOOLEAN DEFAULT 1,
      createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
  console.log('   ✓ Table created\n');
  
  console.log('2. Populating from Persons...');
  const result = db.prepare(`
    INSERT OR IGNORE INTO Client (personId, companyName, type, billingType, isActive, updatedAt)
    SELECT id, name, 'CUSTOMER', 'GST', 1, CURRENT_TIMESTAMP FROM Person
  `).run();
  console.log(`   ✓ Inserted ${result.changes} records\n`);
  
  console.log('3. Verifying...');
  const persons = db.prepare('SELECT COUNT(*) as count FROM Person').get();
  const clients = db.prepare('SELECT COUNT(*) as count FROM Client').get();
  const txns = db.prepare('SELECT COUNT(*) as count FROM Transaction').get();
  
  console.log(`   Persons: ${persons.count}`);
  console.log(`   Clients: ${clients.count}`);
  console.log(`   Transactions: ${txns.count}\n`);
  
  db.close();
  
  console.log('✅ SUCCESS! Restart the app now.\n');
  process.exit(0);
  
} catch (err) {
  console.error('\n❌ ERROR:', err.message, '\n');
  process.exit(1);
}
