const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function migratePersonsToClients() {
  try {
    console.log('Starting migration: Persons → Clients...\n');

    // Get all persons that don't have a client record yet
    const personsWithoutClient = await prisma.person.findMany({
      where: {
        client: null
      }
    });

    console.log(`Found ${personsWithoutClient.length} persons without client records`);

    // Create client records for each person
    let created = 0;
    for (const person of personsWithoutClient) {
      try {
        await prisma.client.create({
          data: {
            personId: person.id,
            companyName: person.name, // Use person name as company name
            type: 'CUSTOMER',
            billingType: 'GST',
            isActive: true
          }
        });
        created++;
        if (created % 10 === 0) console.log(`  Created ${created} client records...`);
      } catch (err) {
        console.error(`  Error creating client for person ${person.id} (${person.name}):`, err.message);
      }
    }

    console.log(`\n✓ Successfully created ${created} client records!\n`);

    // Verify
    const totalClients = await prisma.client.count();
    const totalPersons = await prisma.person.count();
    console.log(`Total Persons: ${totalPersons}`);
    console.log(`Total Clients: ${totalClients}`);

    // Show sample clients
    const sample = await prisma.client.findMany({
      take: 5,
      include: { person: true }
    });
    console.log('\nSample Clients:');
    sample.forEach((c, i) => {
      console.log(`  ${i + 1}. ${c.person.name} (ID: ${c.id})`);
    });

  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await prisma.$disconnect();
  }
}

migratePersonsToClients();
