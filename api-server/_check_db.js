process.env.PRISMA_QUERY_ENGINE_LIBRARY = require('path').join(__dirname, 'node_modules/.prisma/.prisma/client/query_engine-windows.dll.node');
process.env.DATABASE_URL = 'file:C:\\Users\\USER\\AppData\\Roaming\\HorizonCashflowManager\\cashflow_new.db';
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`
    .then(rows => {
        const tables = rows.map(r => r.name);
        console.log('Tables in AppData DB:', tables.join(', '));
        const newTables = ['Product', 'Client', 'Invoice', 'InvoiceItem', 'PurchaseBill', 'ImportLog', 'Payment', 'StockMovement'];
        const missing = newTables.filter(t => !tables.includes(t));
        if (missing.length) {
            console.log('MISSING tables:', missing.join(', '));
        } else {
            console.log('All new tables exist!');
        }
        return prisma.$disconnect();
    })
    .catch(e => { console.error('Error:', e.message); prisma.$disconnect(); });
