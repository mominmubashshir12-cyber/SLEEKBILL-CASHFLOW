// Simple script to create a default admin user
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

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
            password: 'admin', // In production, this should be hashed!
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
