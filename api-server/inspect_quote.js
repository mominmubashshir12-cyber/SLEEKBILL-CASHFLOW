const { PrismaClient } = require('@prisma/client');
const path = require('path');

async function check() {
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
    const dbPath = path.join(appData, 'HorizonCashflowManager', 'cashflow_new.db');
    const dbUrl = "file:" + dbPath;

    const prisma = new PrismaClient({
        datasources: { db: { url: dbUrl } }
    });

    try {
        const rows = await prisma.$queryRawUnsafe('SELECT * FROM "CustomerQuote" LIMIT 1');
        console.log('--- SAMPLE ROW ---');
        console.log(JSON.stringify(rows[0], null, 2));
        console.log('--- KEYS ---');
        console.log(Object.keys(rows[0] || {}).join(', '));
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

check();
