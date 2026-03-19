const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const appDataDb = 'C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';
const envFile = path.join(__dirname, '.env.appdata');

console.log('🔧 Migrating AppData database to new schema...\n');

// Create a temporary .env.appdata file pointing to AppData database
const envContent = `DATABASE_URL="file:${appDataDb}"`;
fs.writeFileSync(envFile, envContent);

try {
  // Step 1: Mark all migrations as applied (baseline)
  console.log('1️⃣  Baseline existing database (mark migrations as applied)');
  
  try {
    execSync(
      `npx prisma migrate resolve --applied -- --schema=prisma/schema.prisma --skip-validation`,
      {
        cwd: __dirname,
        env: { ...process.env, DATABASE_URL: `file:${appDataDb}` },
        stdio: 'inherit'
      }
    );
  } catch (err) {
    // Baseline might fail, that's ok - continue
    console.log('   (Baseline skipped)\n');
  }

  // Step 2: Run all migrations
  console.log('2️⃣  Running migrations on AppData database...\n');
  
  execSync(
    `npx prisma migrate deploy`,
    {
      cwd: __dirname,
      env: { ...process.env, DATABASE_URL: `file:${appDataDb}` },
      stdio: 'inherit'
    }
  );

  console.log('\n✅ Schema migration complete!\n');

  // Step 3: Create clients from persons
  console.log('3️⃣  Creating Client records from Persons...\n');
  
  const { PrismaClient } = require('@prisma/client');
  process.env.DATABASE_URL = `file:${appDataDb}`;
  
  const prisma = new PrismaClient();
  
  (async () => {
    try {
      const persons = await prisma.person.findMany();
      console.log(`   Found ${persons.length} persons`);
      
      let created = 0;
      for (const person of persons) {
        try {
          await prisma.client.upsert({
            where: { personId: person.id },
            update: {},
            create: {
              personId: person.id,
              companyName: person.name,
              type: 'CUSTOMER',
              billingType: 'GST'
            }
          });
          created++;
        } catch (err) {
          // Might already exist
        }
      }
      
      console.log(`   ✓ Created/verified ${created} clients\n`);
      
      const totalClients = await prisma.client.count();
      console.log(`✅ Total Clients in AppData database: ${totalClients}\n`);
      
      await prisma.$disconnect();
      
      // Cleanup
      fs.unlinkSync(envFile);
      process.exit(0);
    } catch (err) {
      console.error('Error creating clients:', err.message);
      await prisma.$disconnect();
      fs.unlinkSync(envFile);
      process.exit(1);
    }
  })();

} catch (err) {
  console.error('❌ Error:', err.message);
  if (fs.existsSync(envFile)) fs.unlinkSync(envFile);
  process.exit(1);
}
