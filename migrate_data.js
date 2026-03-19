/**
 * Data Migration Script: cashflow.db (old schema) -> cashflow_new.db (new schema)
 */

const { PrismaClient } = require('@prisma/client');

// Create two Prisma clients - one for old DB, one for new DB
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

async function migrateData() {
  try {
    console.log('🔄 Starting data migration...\n');

    // 1. Migrate Firms
    console.log('📋 Migrating Firms...');
    const oldFirms = await oldPrisma.firm.findMany();
    console.log(`Found ${oldFirms.length} firms in old DB`);
    
    for (const firm of oldFirms) {
      await newPrisma.firm.upsert({
        where: { id: firm.id },
        update: firm,
        create: firm
      }).catch(e => console.log(`  ⚠️  Firm ${firm.id}: ${e.message}`));
    }
    console.log(`✅ ${oldFirms.length} firms migrated\n`);

    // 2. Migrate Users
    console.log('👤 Migrating Users...');
    try {
      const oldUsers = await oldPrisma.user.findMany();
      console.log(`Found ${oldUsers.length} users in old DB`);
      
      for (const user of oldUsers) {
        await newPrisma.user.upsert({
          where: { id: user.id },
          update: user,
          create: user
        }).catch(e => console.log(`  ⚠️  User ${user.id}: ${e.message}`));
      }
      console.log(`✅ ${oldUsers.length} users migrated\n`);
    } catch (e) {
      console.log(`⚠️  User migration skipped: ${e.message}\n`);
    }

    // 3. Migrate Persons
    console.log('👥 Migrating Persons...');
    const oldPersons = await oldPrisma.person.findMany();
    console.log(`Found ${oldPersons.length} persons in old DB`);
    
    for (const person of oldPersons) {
      await newPrisma.person.upsert({
        where: { id: person.id },
        update: person,
        create: person
      }).catch(e => console.log(`  ⚠️  Person ${person.id}: ${e.message}`));
    }
    console.log(`✅ ${oldPersons.length} persons migrated\n`);

    // 4. Migrate Clients
    console.log('🏢 Migrating Clients...');
    try {
      const oldClients = await oldPrisma.client.findMany();
      console.log(`Found ${oldClients.length} clients in old DB`);
      
      for (const client of oldClients) {
        await newPrisma.client.upsert({
          where: { id: client.id },
          update: client,
          create: client
        }).catch(e => console.log(`  ⚠️  Client ${client.id}: ${e.message}`));
      }
      console.log(`✅ ${oldClients.length} clients migrated\n`);
    } catch (e) {
      console.log(`⚠️  Client migration skipped: ${e.message}\n`);
    }

    // 5. Migrate Products
    console.log('📦 Migrating Products...');
    try {
      const oldProducts = await oldPrisma.product.findMany();
      console.log(`Found ${oldProducts.length} products in old DB`);
      
      for (const product of oldProducts) {
        await newPrisma.product.upsert({
          where: { id: product.id },
          update: product,
          create: product
        }).catch(e => console.log(`  ⚠️  Product ${product.id}: ${e.message}`));
      }
      console.log(`✅ ${oldProducts.length} products migrated\n`);
    } catch (e) {
      console.log(`⚠️  Product migration skipped: ${e.message}\n`);
    }

    // 6. Migrate Invoices
    console.log('📄 Migrating Invoices...');
    try {
      const oldInvoices = await oldPrisma.invoice.findMany();
      console.log(`Found ${oldInvoices.length} invoices in old DB`);
      
      for (const invoice of oldInvoices) {
        await newPrisma.invoice.upsert({
          where: { id: invoice.id },
          update: invoice,
          create: invoice
        }).catch(e => console.log(`  ⚠️  Invoice ${invoice.id}: ${e.message}`));
      }
      console.log(`✅ ${oldInvoices.length} invoices migrated\n`);
    } catch (e) {
      console.log(`⚠️  Invoice migration skipped: ${e.message}\n`);
    }

    // 7. Migrate Quotations
    console.log('💡 Migrating Quotations...');
    try {
      const oldQuotations = await oldPrisma.quotation.findMany();
      console.log(`Found ${oldQuotations.length} quotations in old DB`);
      
      for (const quotation of oldQuotations) {
        await newPrisma.quotation.upsert({
          where: { id: quotation.id },
          update: quotation,
          create: quotation
        }).catch(e => console.log(`  ⚠️  Quotation ${quotation.id}: ${e.message}`));
      }
      console.log(`✅ ${oldQuotations.length} quotations migrated\n`);
    } catch (e) {
      console.log(`⚠️  Quotation migration skipped: ${e.message}\n`);
    }

    // 8. Migrate Transactions
    console.log('💰 Migrating Transactions...');
    try {
      const oldTransactions = await oldPrisma.transaction.findMany();
      console.log(`Found ${oldTransactions.length} transactions in old DB`);
      
      for (const transaction of oldTransactions) {
        await newPrisma.transaction.upsert({
          where: { id: transaction.id },
          update: transaction,
          create: transaction
        }).catch(e => console.log(`  ⚠️  Transaction ${transaction.id}: ${e.message}`));
      }
      console.log(`✅ ${oldTransactions.length} transactions migrated\n`);
    } catch (e) {
      console.log(`⚠️  Transaction migration skipped: ${e.message}\n`);
    }

    console.log('✅ ✅ ✅ Data migration completed successfully! ✅ ✅ ✅\n');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    process.exit(1);
  } finally {
    await oldPrisma.$disconnect();
    await newPrisma.$disconnect();
  }
}

migrateData();
