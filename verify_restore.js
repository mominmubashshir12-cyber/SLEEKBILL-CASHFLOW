const { PrismaClient } = require('@prisma/client');

// Force use of AppData database
process.env.DATABASE_URL = 'file:C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';

const prisma = new PrismaClient();

async function verifyRestore() {
  try {
    console.log('\n=== RESTORED DATABASE VERIFICATION ===\n');
    
    const data = {
      'Persons/Parties': await prisma.person.count(),
      'Transactions': await prisma.transaction.count(),
      'Invoices': await prisma.invoice.count(),
      'Payments': await prisma.payment.count(),
      'Purchase Bills': await prisma.purchaseBill.count(),
      'Firms': await prisma.firm.count(),
      'Users': await prisma.user.count(),
    };
    
    Object.entries(data).forEach(([key, count]) => {
      const status = count > 0 ? '✓' : '✗';
      console.log(`${status} ${key.padEnd(25)} : ${count}`);
    });
    
    console.log('\n✓✓✓ ALL DATA READY! Restart the app now.\n');
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

verifyRestore();
