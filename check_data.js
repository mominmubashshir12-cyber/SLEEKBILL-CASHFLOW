const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  try {
    console.log('=== Person Records ===');
    const personCount = await prisma.person.count();
    const persons = await prisma.person.findMany({ take: 3 });
    console.log('Total Persons:', personCount);
    console.log(JSON.stringify(persons, null, 2));
    
    console.log('\n=== Client Records ===');
    const clientCount = await prisma.client.count();
    const clients = await prisma.client.findMany({ take: 3 });
    console.log('Total Clients:', clientCount);
    console.log(JSON.stringify(clients, null, 2));
    
    console.log('\n=== Checking Client-Person Relationship ===');
    const clientsWithPerson = await prisma.client.findMany({
      include: { person: true },
      take: 3
    });
    console.log(JSON.stringify(clientsWithPerson, null, 2));
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await prisma.$disconnect();
  }
})();
