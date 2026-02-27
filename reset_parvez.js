const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
    datasources: {
        db: {
            url: 'file:../src-tauri/data/cashflow_new.db',
        },
    },
});

async function main() {
    // Update Parvez to have password "1234"
    const user = await prisma.user.update({
        where: { username: 'Parvez' },
        data: { password: '1234' }
    });
    console.log(`Reset password for user: ${user.username} to '1234'`);
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
