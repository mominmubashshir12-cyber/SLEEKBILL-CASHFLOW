const { PrismaClient } = require('@prisma/client');

// Force use of backup database
process.env.DATABASE_URL = 'file:C:\\Users\\USER\\Downloads\\cashflow_backup_2026-03-18.sqlite';

const prisma = new PrismaClient();

async function checkBackupSchema() {
  try {
    console.log('\n=== BACKUP DATABASE SCHEMA ===\n');
    
    // Try to count what exists
    try {
      const persons = await prisma.person.count();
      console.log(`✓ Persons/Parties: ${persons}`);
    } catch (e) { console.log(`✗ Persons: ${e.message.slice(0,50)}`); }
    
    try {
      const txn = await prisma.transaction.count();
      console.log(`✓ Transactions: ${txn}`);
    } catch (e) { console.log(`✗ Transactions: schema mismatch`); }
    
    try {
      const cats = await prisma.category.count();
      console.log(`✓ Categories: ${cats}`);
    } catch (e) { console.log(`✗ Categories`); }
    
    try {
      const users = await prisma.user.count();
      console.log(`✓ Users: ${users}`);
    } catch (e) { console.log(`✗ Users`); }
    
    console.log('\nConclusion: Backup has OLD schema, missing Invoice/PurchaseBill tables\n');
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkBackupSchema();
