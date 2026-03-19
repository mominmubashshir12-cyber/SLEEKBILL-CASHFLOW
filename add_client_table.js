const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

// Work with the clean backup
const cleanDb = new Database('./restore_clean_backup.db');

console.log('\n🔄 Adding Client table to clean backup...\n');

try {
  // Create Client table
  cleanDb.exec(`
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
  
  console.log('✓ Created Client table');
  
  // Create Invoice table
  cleanDb.exec(`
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
  
  console.log('✓ Created Invoice table');
  
  // Create PurchaseBill table
  cleanDb.exec(`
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
  
  console.log('✓ Created PurchaseBill table\n');

  // Get all persons
  const getPersons = cleanDb.prepare('SELECT id, name FROM Person ORDER BY id');
  const persons = getPersons.all();
  
  console.log(`📊 Found ${persons.length} persons\n`);
  console.log('👤 Creating Client records...\n');
  
  // Create clients
  const insertClient = cleanDb.prepare(`
    INSERT INTO Client (personId, companyName, type, billingType, isActive, updatedAt)
    VALUES (?, ?, 'CUSTOMER', 'GST', 1, CURRENT_TIMESTAMP)
  `);
  
  let created = 0;
  for (let i = 0; i < persons.length; i++) {
    const person = persons[i];
    try {
      insertClient.run(person.id, person.name);
      created++;
      if ((i + 1) % 25 === 0) {
        console.log(`   ✓ ${i + 1}/${persons.length} clients created...`);
      }
    } catch (err) {
      if (!err.message.includes('UNIQUE')) {
        console.log(`   ✗ Error for ${person.name}: ${err.message.slice(0, 40)}`);
      }
    }
  }
  
  console.log(`\n✅ Migration complete!`);
  console.log(`   Created: ${created} clients\n`);
  
  // Verify
  const countClients = cleanDb.prepare('SELECT COUNT(*) as count FROM Client').get();
  const countPersons = cleanDb.prepare('SELECT COUNT(*) as count FROM Person').get();
  const countTransactions = cleanDb.prepare('SELECT COUNT(*) as count FROM Transaction').get();
  
  console.log('📋 Database summary:');
  console.log(`   Persons: ${countPersons.count}`);
  console.log(`   Clients: ${countClients.count}`);
  console.log(`   Transactions: ${countTransactions.count}\n`);
  
  cleanDb.close();
  
  // Now copy to AppData
  console.log('🔄 Copying updated database to AppData...\n');
  const appDataPath = 'C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';
  fs.copyFileSync('./restore_clean_backup.db', appDataPath);
  
  console.log(`✓ Updated AppData database at:`);
  console.log(`  ${appDataPath}\n`);
  console.log('🎉 Ready to restart the app!\n');
  
} catch (err) {
  console.error('❌ Error:', err.message);
  cleanDb.close();
  process.exit(1);
}
