const { PrismaClient } = require('@prisma/client');

// Use backup database
process.env.DATABASE_URL = 'file:C:\\Users\\USER\\Downloads\\cashflow_backup_2026-03-18.sqlite';

const prisma = new PrismaClient();

async function migrateBackupToNewSchema() {
  try {
    console.log('Starting backup migration to new schema...\n');

    // Get all persons from OLD database
    const persons = await prisma.person.findMany();
    console.log(`Found ${persons.length} persons in backup\n`);

    // Disconnect from old DB
    await prisma.$disconnect();

    // Now connect to NEW database and create Client records
    process.env.DATABASE_URL = 'file:C:\\Users\\USER\\Downloads\\cashflow_backup_2026-03-18.sqlite';
    
    const prismaNew = new PrismaClient();
    
    // Check if Client table exists, if not run migrations first
    try {
      await prismaNew.client.findFirst();
      console.log('✓ New schema tables exist');
    } catch (err) {
      console.log('✗ New schema missing - need to run: npx prisma migrate deploy');
      console.log('This will add Invoice, PurchaseBill, Client tables to backup');
      await prismaNew.$disconnect();
      process.exit(1);
    }

    // Create Client records for each Person
    let created = 0;
    for (const person of persons) {
      try {
        await prismaNew.client.create({
          data: {
            personId: person.id,
            companyName: person.name,
            type: 'CUSTOMER',
            billingType: 'GST',
            isActive: true
          }
        });
        created++;
      } catch (err) {
        console.error(`Error for ${person.name}:`, err.message.slice(0, 50));
      }
    }

    console.log(`✓ Created ${created} client records\n`);
    
    await prismaNew.$disconnect();

  } catch (err) {
    console.error('Migration error:', err.message);
  }
}

migrateBackupToNewSchema();
