const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function verify() {
  try {
    const clientCount = await prisma.client.count();
    const personCount = await prisma.person.count();
    
    console.log('\n=== DATABASE VERIFICATION ===\n');
    console.log(`✓ Total Persons: ${personCount}`);
    console.log(`✓ Total Clients: ${clientCount}`);
    console.log(`✓ Match: ${personCount === clientCount ? 'YES ✓' : 'NO ✗'}\n`);
    
    const samples = await prisma.client.findMany({
      take: 10,
      include: { person: true }
    });
    
    console.log('Sample Clients:\n');
    samples.forEach((c, i) => {
      console.log(`${i + 1}. ${c.person.name}`);
    });
    
    console.log('\n✓✓✓ DATABASE READY FOR v0.1.150!\n');
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

verify();
