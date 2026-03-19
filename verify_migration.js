const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  try {
    const count = await prisma.person.count();
    console.log('✅ Persons in migrated DB:', count);
    
    if (count > 0) {
      const samples = await prisma.person.findMany({ select: { id: true, name: true }, take: 5 });
      console.log('Sample names:', samples.map(p => p.name).join(', '));
    }
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
})();
