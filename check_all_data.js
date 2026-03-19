const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkAllData() {
  try {
    console.log('\n=== DATABASE DATA AUDIT ===\n');
    
    const stats = {
      'Persons': await prisma.person.count(),
      'Clients': await prisma.client.count(),
      'Transactions': await prisma.transaction.count(),
      'Invoices': await prisma.invoice.count(),
      'Purchase Bills': await prisma.purchaseBill.count(),
      'Payments': await prisma.payment.count(),
      'Quotations': await prisma.quotation.count(),
      'Firms': await prisma.firm.count(),
      'Users': await prisma.user.count(),
    };
    
    Object.entries(stats).forEach(([key, count]) => {
      console.log(`${key.padEnd(20)} : ${count}`);
    });
    
    console.log('\n');
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkAllData();
