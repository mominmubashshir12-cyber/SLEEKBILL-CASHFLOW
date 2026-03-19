#!/usr/bin/env node
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

// Path to the backup database in AppData
const appDataPath = 'C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';

async function runMigrationsAndCreateClients() {
  try {
    console.log('🔧 Starting backup schema migration...\n');
    
    // Check if database exists
    if (!fs.existsSync(appDataPath)) {
      console.error('✗ Database not found at:', appDataPath);
      process.exit(1);
    }

    console.log('1️⃣  Connecting to backup database...');
    const db = new sqlite3.Database(appDataPath, (err) => {
      if (err) {
        console.error('✗ Connection error:', err);
        process.exit(1);
      }
    });

    // Check if Client table exists
    db.all(`SELECT name FROM sqlite_master WHERE type='table' AND name='Client'`, (err, tables) => {
      if (err) {
        console.error('✗ Query error:', err);
        db.close();
        process.exit(1);
      }

      if (!tables || tables.length === 0) {
        console.log('✗ Client table does NOT exist in backup database');
        console.log('✗ Need to run Prisma migrations first\n');
        console.log('Run this command to add new schema tables:');
        console.log('  cd c:\\Users\\USER\\Desktop\\cashflow-app');
        console.log('  set DATABASE_URL=file:C:\\\\Users\\\\USER\\\\AppData\\\\Roaming\\\\HorizonCashflowManager\\\\cashflow_new.db');
        console.log('  npx prisma migrate deploy');
        db.close();
        process.exit(1);
      }

      console.log('✓ Client table exists\n');

      // Now get all persons and create clients
      console.log('2️⃣  Fetching all persons from backup...');
      db.all(`SELECT id, name FROM Person ORDER BY id`, (err, persons) => {
        if (err) {
          console.error('✗ Error fetching persons:', err);
          db.close();
          process.exit(1);
        }

        console.log(`✓ Found ${persons.length} persons\n`);
        console.log('3️⃣  Creating Client records for each Person...\n');

        let created = 0;
        let skipped = 0;

        // Insert clients one by one
        const insertClient = (index) => {
          if (index >= persons.length) {
            console.log(`\n✓ Migration complete!`);
            console.log(`  ✓ Created: ${created} clients`);
            console.log(`  ⊘ Skipped: ${skipped} (already exist)\n`);
            db.close();
            process.exit(0);
          }

          const person = persons[index];
          const sql = `
            INSERT OR IGNORE INTO Client (personId, companyName, type, billingType, isActive)
            VALUES (?, ?, 'CUSTOMER', 'GST', 1)
          `;

          db.run(sql, [person.id, person.name], function(err) {
            if (err) {
              console.error(`  ✗ Error for "${person.name}":`, err.message);
              skipped++;
            } else if (this.changes > 0) {
              console.log(`  ✓ #${index + 1}: ${person.name}`);
              created++;
            } else {
              skipped++;
            }

            // Recurse to next
            insertClient(index + 1);
          });
        };

        insertClient(0);
      });
    });

  } catch (err) {
    console.error('Fatal error:', err);
    process.exit(1);
  }
}

runMigrationsAndCreateClients();
