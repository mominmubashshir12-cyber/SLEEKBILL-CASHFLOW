const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
    try {
        console.log('--- DATABASE DIAGNOSTIC ---');
        console.log('DATABASE_URL:', process.env.DATABASE_URL);

        const counts = {
            users: await prisma.user.count(),
            invoices: await prisma.invoice.count(),
            purchaseBills: await prisma.purchaseBill.count(),
            products: await prisma.product.count(),
            transactions: await prisma.transaction.count(),
            quotes: await prisma.quotation.count(),
            clients: await prisma.client.count(),
            parties: await prisma.person.count()
        };

        console.log('Record Counts:', JSON.stringify(counts, null, 2));

        if (counts.invoices > 0) {
            const lastInvoice = await prisma.invoice.findFirst({ orderBy: { id: 'desc' } });
            console.log('Last Invoice Date:', lastInvoice.date);
        }

    } catch (e) {
        console.error('Diagnostic error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

check();
