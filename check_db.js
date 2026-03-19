const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
    datasources: { db: { url: 'file:C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db' } }
});

async function main() {
    try {
        console.log('Invoices:', await prisma.invoice.count());
        console.log('Clients:', await prisma.client.count());
        console.log('Users:', await prisma.user.count());
        console.log('Products:', await prisma.product.count());
        const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;`;
        console.log('Tables:', tables.map(function (t) { return t.name; }).join(', '));
    } catch (e) {
        console.error('ERR:', e.message);
    } finally {
        await prisma.$disconnect();
    }
}
main();
