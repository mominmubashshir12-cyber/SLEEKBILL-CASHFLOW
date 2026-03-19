#!/usr/bin/env node
/**
 * Add Client table to AppData database using raw SQL queries
 */

const path = require('path');
const appDataPath = path.resolve(process.env.APPDATA, 'HorizonCashflowManager', 'cashflow_new.db');

// Direct async/await approach using Promise
const addClientTable = async () => {
  try {
    // Import @prisma/client which is already installed
    const { PrismaClient } = require('@prisma/client');
    
    // DO NOT set DATABASE_URL here - use default from .env which points to project directory
    // We'll execute raw SQL directly to the AppData database file
    
    console.log('\n🔧 Modifying AppData database...\n');
    console.log('File:', appDataPath, '\n');
    
    // We'll use Prisma's raw query capability
    // But first, let's try using the execute from @prisma/internals if available
    
    // Simple approach: Run sql statements using a subprocess
    const { execSync } = require('child_process');
    
    // Create a temp .env.local for this override
    const tempEnv = `DATABASE_URL="file:C:\\Users\\${process.env.USERNAME}\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db"`;
    
    const fs = require('fs');
    fs.writeFileSync('.env.appdata.temp', tempEnv);
    
    console.log('Step 1: Creating Client table...\n');
    
    // Now use Prisma to create and populate
    const setupScript = `
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  try {
    // Try to query Client table
    const clientCount = await prisma.$queryRaw\`SELECT COUNT(*) as count FROM Client\`;
    console.log('Client table already exists');
  } catch (err) {
    // Table doesn't exist, create it
    console.log('Creating Client table...');
    await prisma.$executeRaw\`
      CREATE TABLE Client (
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
      )\`;
  }
  
  console.log('Populating Client records from Persons...');
  const result = await prisma.$executeRaw\`
    INSERT OR IGNORE INTO Client (personId, companyName, type, billingType, isActive, updatedAt)
    SELECT id, name, 'CUSTOMER', 'GST', 1, CURRENT_TIMESTAMP FROM Person\`;
  
  console.log('✓ Processed records');
  
  // Verify
  const persons = await prisma.$queryRaw\`SELECT COUNT(*) as count FROM Person\`;
  const clients = await prisma.$queryRaw\`SELECT COUNT(*) as count FROM Client\`;
  
  console.log('Database summary:');
  console.log('  Persons: ' + persons[0].count);
  console.log('  Clients: ' + clients[0].count);
  
  await prisma.$disconnect();
  console.log('✅ Complete!');
  process.exit(0);
})();
    `;
    
    fs.writeFileSync('./temp_setup.js', setupScript);
    
    // Execute with the temporary env
    try {
      execSync('node ./temp_setup.js', {
        env: { ...process.env, DATABASE_URL: `file:${appDataPath}` },
        stdio: 'inherit'
      });
    } catch (err) {
      console.error('Error executing setup:', err.message);
    }
    
    // Cleanup
    fs.unlinkSync('.env.appdata.temp');
    fs.unlinkSync('./temp_setup.js');
    
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
};

addClientTable();
