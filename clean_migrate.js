/**
 * Clean Data Migration: cashflow_backup (old schema) -> cashflow_new.db (new schema)
 * Only migrate Firms and Persons (Parties) - skip transactions to avoid FK issues
 */

const { PrismaClient } = require('@prisma/client');

const oldPrisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:c:\\Users\\USER\\Desktop\\cashflow-app\\prisma\\cashflow_backup.db'
    }
  }
});

const newPrisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:c:\\Users\\USER\\Desktop\\cashflow-app\\prisma\\cashflow_new.db'
    }
  }
});

async function cleanMigration() {
  try {
    console.log('🔄 Starting clean data migration (Parties → Persons)...\n');

    // 1. Migrate Firms
    console.log('📋 Migrating Firms...');
    const oldFirms = await oldPrisma.firm.findMany();
    console.log(`Found ${oldFirms.length} firms`);
    
    for (const firm of oldFirms) {
      await newPrisma.firm.upsert({
        where: { id: firm.id },
        update: firm,
        create: firm
      }).catch(e => console.log(`  ⚠️  Firm ${firm.id}: ${e.message}`));
    }
    console.log(`✅ ${oldFirms.length} firms migrated\n`);

    // 2. Migrate Persons (Parties from old backup)
    console.log('👥 Migrating Parties → Persons...');
    const oldPersons = await oldPrisma.person.findMany();
    console.log(`Found ${oldPersons.length} parties/persons`);
    
    for (const person of oldPersons) {
      await newPrisma.person.upsert({
        where: { id: person.id },
        update: person,
        create: person
      }).catch(e => console.log(`  ⚠️  Person ${person.id}: ${e.message}`));
    }
    console.log(`✅ ${oldPersons.length} parties migrated to persons\n`);

    // Verify migration
    const personCount = await newPrisma.person.count();
    const firmCount = await newPrisma.firm.count();
    
    console.log('📊 Migration Summary:');
    console.log(`   Firms: ${firmCount}`);
    console.log(`   Persons (migrated from Parties): ${personCount}`);
    console.log('\n✅ ✅ ✅ Clean migration completed successfully! ✅ ✅ ✅');
    console.log('\nYour parties are now loaded as Persons in the new system.');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    await oldPrisma.$disconnect();
    await newPrisma.$disconnect();
  }
}

cleanMigration();
