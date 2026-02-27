// Create admin user in the Tauri database
const { PrismaClient } = require('@prisma/client');

// Point to the Tauri database location
const prisma = new PrismaClient({
    datasource: {
        url: 'file:../src-tauri/data/cashflow_new.db'
    }
});

async function main() {
    // Check if admin user already exists
    const existing = await prisma.user.findFirst({
        where: { username: 'admin' }
    });

    if (existing) {
        console.log('Admin user already exists');
        return;
    }

    // Create admin user
    const user = await prisma.user.create({
        data: {
            username: 'admin',
            password: 'admin',
            role: 'admin'
        }
    });

    console.log('Created admin user:', user);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
