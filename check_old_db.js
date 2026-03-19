const { PrismaClient } = require('@prisma/client');

// Read from old database
process.env.DATABASE_URL = 'file:./cashflow.db';
const oldPrisma = new PrismaClient();

// Write to new database
const { PrismaClient: NewPrisma } = require('@prisma/client');
const newPrisma = new NewPrisma({
  datasources: {
    db: {
      url: 'file:./cashflow_new.db'
    }
  }
});

(async () => {
  try {
    console.log('Checking what exists in old database...');
    
    // List all tables
    const tables = await oldPrisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;`;
    console.log('Tables in old DB:', tables.map(t => t.name).join(', '));
    
    // Get row counts
    const personCount = await oldPrisma.person.count().catch(() => 0);
    console.log(`Persons in old DB: ${personCount}`);
    
    // Try to fetch some persons
    const persons = await oldPrisma.person.findMany({ take: 5 }).catch(() => []);
    console.log('Sample persons:', JSON.stringify(persons.slice(0, 2), null, 2));
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await oldPrisma.$disconnect();
    await newPrisma.$disconnect();
  }
})();
