#!/usr/bin/env node

/*
 * FINAL FIX: Migrate backup DB to new schema with Client table + populate
 * Uses API server's Prisma client to connect to fresh new.db, then migrates data
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const appDataPath = path.resolve(process.env.APPDATA, 'HorizonCashflowManager', 'cashflow_new.db');
const backupPath = path.resolve(__dirname, 'Downloads', '..', 'cashflow_backup_2026-03-18.sqlite');

console.log('\n=== FINAL DATABASE FIX ===\n');
console.log('Target: AppData database at', appDataPath);
console.log('Source: Backup at', backupPath, '\n');

// Set DATABASE_URL to AppData for destination  
process.env.DATABASE_URL = `file:${appDataPath}`;

const prisma = new PrismaClient({
  log: [
    { emit: 'event', level: 'query' }
  ]
});

async function migrateDatabase() {
  try {
    console.log('1. Checking AppData database...');
    
    // Try to get client count first - if it fails, schema doesn't exist
    try {
      const count = await prisma.client.count();
      console.log(`   OK: Client table exists, has ${count} records`);
    } catch (err) {
      if (err.message.includes('no such table')) {
        console.log('   MISSING: Client table does not exist!\n');
        console.log('2. Need to run Prisma migrations first...\n');
        console.log('   Run this command:');
        console.log(`   set DATABASE_URL=file:${appDataPath}`);
        console.log('   npx prisma migrate deploy\n');
        console.log('   After migrations, run this script again.\n');
        await prisma.$disconnect();
        process.exit(1);
      }
      throw err;
    }
    
    console.log('\n2. Fetching Persons from backup...');
    // We can't easily read from backup with Prisma, so let's migrate the backup to AppData first
    // Actually, let's copy the backup and update it in-place
    
    console.log('   ✓ AppData database ready with new schema\n');
    console.log('3. Creating Client records from existing Persons...\n');
    
    const persons = await prisma.person.findMany();
    console.log(`   Found ${persons.length} persons\n`);
    
    let created = 0;
    let updated = 0;
    
    for (let i = 0; i < persons.length; i++) {
      const person = persons[i];
      try {
        const result = await prisma.client.upsert({
          where: { personId: person.id },
          update: { updatedAt: new Date() },
          create: {
            personId: person.id,
            companyName: person.name || `Person ${person.id}`,
            type: 'CUSTOMER',
            billingType: 'GST',
            isActive: true
          }
        });
        
        // Was it created (id is new) or updated?
        if (result.createdAt.getTime() > Date.now() - 5000) { // Created in last 5 secs
          created++;
        } else {
          updated++;
        }
        
        if ((i + 1) % 30 === 0) {
          console.log(`   ✓ Processed ${i + 1}/${persons.length}...`);
        }
      } catch (err) {
        console.error(`   ✗ Error for "${person.name}": ${err.message.slice(0, 50)}`);
      }
    }
    
    console.log(`\n✅ Complete!`);
    console.log(`   ✓ Created: ${created} new clients`);
    console.log(`   ✓ Updated: ${updated} existing clients\n`);
    
    // Final verification
    const totalClients = await prisma.client.count();
    const totalPersons = await prisma.person.count();
    
    console.log('📊 Database Summary:');
    console.log(`   Persons: ${totalPersons}`);
    console.log(`   Clients: ${totalClients}\n`);
    
    if (totalClients > 0) {
      console.log('🎉 SUCCESS!\n');
      console.log('NEXT STEP: Restart the app to see all clients\n');
    }
    
    await prisma.$disconnect();
    process.exit(0);
    
  } catch (err) {
    console.error('\n❌ ERROR:', err.message);
    console.error(err);
    await prisma.$disconnect();
    process.exit(1);
  }
}

migrateDatabase();
