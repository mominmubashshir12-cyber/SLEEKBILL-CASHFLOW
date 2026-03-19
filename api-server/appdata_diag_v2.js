const { PrismaClient } = require('@prisma/client');
const path = require('path');
const fs = require('fs');

async function check() {
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
    const dbPath = path.join(appData, 'HorizonCashflowManager', 'cashflow_new.db');
    const dbUrl = `file:${dbPath}`;

    console.log('--- APPDATA DATABASE DIAGNOSTIC V2 ---');

    const prisma = new PrismaClient({
        datasources: {
            db: {
                url: dbUrl
            }
        }
    });

    try {
        const counts = {
            invoices: await prisma.invoice.count(),
            purchaseBills: await prisma.purchaseBill.count(),
        };
        console.log('Total Counts:', counts);

        if (counts.invoices > 0) {
            const firstInv = await prisma.invoice.findFirst({ orderBy: { date: 'asc' } });
            const lastInv = await prisma.invoice.findFirst({ orderBy: { date: 'desc' } });
            console.log('Invoices Date Range:', { first: firstInv.date, last: lastInv.date });

            const now = new Date();
            const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);
            console.log('12 Months Filter Start:', twelveMonthsAgo);

            const withinFilter = await prisma.invoice.count({ where: { date: { gte: twelveMonthsAgo } } });
            console.log('Invoices within 12 months:', withinFilter);
        }

    } catch (e) {
        console.error('Diagnostic error:', e);
    } finally {
        await prisma.$disconnect();
    }
}

check();
