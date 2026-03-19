const { PrismaClient } = require('@prisma/client');

// Read from old database
process.env.DATABASE_URL = 'file:./cashflow.db';
const oldPrisma = new PrismaClient();

(async () => {
  try {
    const clientCount = await oldPrisma.client.count();
    console.log(`Clients in old DB: ${clientCount}`);
    
    const clients = await oldPrisma.client.findMany({ take: 5 });
    console.log('Sample clients:', JSON.stringify(clients.slice(0, 2), null, 2));
    
    // Also check User table since the error mentioned it
    try {
      const userCount = await oldPrisma.user.count();
      console.log(`\nUsers in old DB: ${userCount}`);
    } catch (e) {
      console.log('\nUser table error:', e.message);
    }
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await oldPrisma.$disconnect();
  }
})();
