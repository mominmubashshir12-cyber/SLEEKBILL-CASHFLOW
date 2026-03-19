const { PrismaClient } = require('@prisma/client');
const path = require('path');
const fs = require('fs');

async function check() {
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
    const dbPath = path.join(appData, 'HorizonCashflowManager', 'cashflow_new.db');
    const dbUrl = `file:${dbPath}`;

    console.log('--- APPDATA DATABASE DIAGNOSTIC ---');
    console.log('Target DB Path:', dbPath);
    console.log('Exists:', fs.existsSync(dbPath));

    if (!fs.existsSync(dbPath)) {
        console.error('AppData DB does not exist at this path!');
        return;
    }

    const prisma = new PrismaClient({
        datasources: {
            db: {
                url: dbUrl
            }
        }
    });

    try {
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
    } catch (e) {
        console.error('Diagnostic error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

check();
