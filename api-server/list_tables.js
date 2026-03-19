const { PrismaClient } = require('@prisma/client');
const path = require('path');

async function list() {
    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
    const dbPath = path.join(appData, 'HorizonCashflowManager', 'cashflow_new.db');
    const dbUrl = "file:" + dbPath;

    const prisma = new PrismaClient({
        datasources: { db: { url: dbUrl } }
    });

    try {
        const tables = await prisma.$queryRawUnsafe("SELECT name FROM sqlite_master WHERE type='table';");
        console.log('--- TABLES ---');
        for (let i = 0; i < tables.length; i++) {
            const name = tables[i].name;
            try {
                const countRes = await prisma.$queryRawUnsafe('SELECT COUNT(*) as c FROM "' + name + '";');
                console.log(name + ": " + countRes[0].c);
            } catch (e) {
                console.log(name + ": error");
            }
        }
    } catch (e) {
        console.error(e);
    } finally {
        await prisma.$disconnect();
    }
}

list();
