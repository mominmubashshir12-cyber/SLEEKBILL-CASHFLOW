#!/usr/bin/env node
// Simple migration using Prisma to fix the AppData database

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const appDataDb = 'C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';
const envPath = path.join(__dirname, '.env');

// Read current .env
let envContent = fs.readFileSync(envPath, 'utf8');
const originalDb = envContent;

console.log('🔧 Fixing AppData database schema...\n');

// Temporarily set DATABASE_URL to AppData
const appDataEnv = `DATABASE_URL="file:${appDataDb}"`;
fs.writeFileSync(envPath, appDataEnv);

console.log('1️⃣  Set DATABASE_URL to AppData database');
console.log(`   ${appDataDb}\n`);

console.log('2️⃣  Running: npx prisma migrate resolve --applied');

const proc = spawn('npx', ['prisma', 'migrate', 'resolve', '--applied', '20260110083657_reset_for_production'], {
  cwd: __dirname,
  stdio: 'inherit',
  shell: true
});

proc.on('close', (code) => {
  if (code === 0) {
    console.log('\n3️⃣  Running: npx prisma migrate deploy\n');
    
    const deploy = spawn('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: __dirname,
      stdio: 'inherit',
      shell: true
    });

    deploy.on('close', (deployCode) => {
      // Restore original .env
      fs.writeFileSync(envPath, originalDb);
      console.log('\n✓ Restored original .env\n');
      
      if (deployCode === 0) {
        console.log('✅ AppData database schema updated successfully!\n');
        process.exit(0);
      } else {
        console.log('❌ Deploy failed\n');
        process.exit(1);
      }
    });
  } else {
    fs.writeFileSync(envPath, originalDb);
    console.log('❌ Resolve failed\n');
    process.exit(1);
  }
});
