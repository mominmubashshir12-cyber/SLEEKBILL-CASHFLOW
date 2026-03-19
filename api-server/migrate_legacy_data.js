const { PrismaClient } = require('@prisma/client');
const path = require('path');

async function migrate() {
    console.log('--- STARTING DATA MIGRATION V3 ---');

    const appData = process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming');
    const dbPath = path.join(appData, 'HorizonCashflowManager', 'cashflow_new.db');
    const dbUrl = "file:" + dbPath;

    console.log('Target Database:', dbPath);

    const prisma = new PrismaClient({
        datasources: { db: { url: dbUrl } }
    });

    try {
        const legacyQuotes = await prisma.$queryRawUnsafe('SELECT * FROM "CustomerQuote"');
        console.log(`Found ${legacyQuotes.length} legacy quotes`);

        for (const lq of legacyQuotes) {
            const qNum = lq.quoteNumber || lq.quotationNumber;
            if (!qNum) {
                console.log(`  - Skipping quote with no number (ID: ${lq.id})`);
                continue;
            }

            console.log(`Processing Quote ${qNum}...`);

            // Check if already exists
            const existing = await prisma.quotation.findUnique({
                where: { quotationNumber: qNum }
            });

            if (existing) {
                console.log(`  - Already exists in Quotation table. Skipping.`);
                continue;
            }

            // Create Quotation
            const newQuote = await prisma.quotation.create({
                data: {
                    quotationNumber: qNum,
                    date: new Date(lq.date),
                    validUntil: lq.validUntil ? new Date(lq.validUntil) : null,
                    clientId: lq.clientId,
                    subtotal: parseFloat(lq.subtotal) || 0,
                    totalTax: parseFloat(lq.totalTax) || 0,
                    grandTotal: parseFloat(lq.grandTotal) || 0,
                    status: lq.status || 'ACCEPTED',
                    notes: lq.notes,
                    terms: lq.terms,
                }
            });
            console.log(`  - Created Quotation ${newQuote.id}`);

            // Migrate Items
            const items = await prisma.$queryRawUnsafe('SELECT * FROM "CustomerQuoteItem" WHERE "quotationId" = ' + lq.id);
            console.log(`  - Found ${items.length} items for this quote`);

            for (const li of items) {
                await prisma.quotationItem.create({
                    data: {
                        quotationId: newQuote.id,
                        description: li.description || 'No Description',
                        quantity: parseFloat(li.quantity) || 0,
                        unit: li.unit,
                        rate: parseFloat(li.rate) || 0,
                        amount: parseFloat(li.amount) || 0,
                        gstRate: parseFloat(li.gstRate) || 0,
                        totalAmount: parseFloat(li.totalAmount) || 0,
                        sortOrder: li.sortOrder || 0
                    }
                });
            }
        }

        console.log('Migration finished successfully!');
    } catch (err) {
        console.error('CRITICAL MIGRATION ERROR:');
        console.error(err);
    } finally {
        await prisma.$disconnect();
    }
}

migrate();
