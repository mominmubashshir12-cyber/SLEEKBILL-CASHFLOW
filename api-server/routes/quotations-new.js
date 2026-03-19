/**
 * Customer-Facing Quotations / Proforma API
 * Registered as: /api/quotes
 *
 * Uses a separate table `CustomerQuote` (and `CustomerQuoteItem`) to avoid
 * collision with the legacy internal Quotation table created by ensureSchema().
 *
 * Auto-migration: creates the tables on first request if they don't exist.
 */

const express = require('express');
const router = express.Router();
const prisma = require('../db');

// ── Auto-migration ────────────────────────────────────────────────────────────
let tablesReady = false;
async function ensureTables() {
    if (tablesReady) return;
    try {
        const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table';`;
        const names = tables.map(t => t.name);

        if (!names.includes('CustomerQuote')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "CustomerQuote" (
                    "id"              INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "quoteNumber"     TEXT    NOT NULL UNIQUE,
                    "date"            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "validUntil"      DATETIME,
                    "clientId"        INTEGER NOT NULL,
                    "placeOfSupply"   TEXT,
                    "subtotal"        REAL    NOT NULL DEFAULT 0,
                    "totalTax"        REAL    NOT NULL DEFAULT 0,
                    "grandTotal"      REAL    NOT NULL DEFAULT 0,
                    "status"          TEXT    NOT NULL DEFAULT 'DRAFT',
                    "notes"           TEXT,
                    "terms"           TEXT,
                    "firmId"          INTEGER DEFAULT 1,
                    "createdAt"       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "updatedAt"       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT "CustomerQuote_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id")
                );
            `);
            console.log('✅ CustomerQuote table created');
        } else {
            const cols = await prisma.$queryRaw`PRAGMA table_info(CustomerQuote);`;
            if (!cols.find(c => c.name === 'firmId')) {
                await prisma.$executeRawUnsafe(`ALTER TABLE "CustomerQuote" ADD COLUMN "firmId" INTEGER DEFAULT 1;`);
                console.log('✅ Added firmId to CustomerQuote');
            }
        }

        if (!names.includes('CustomerQuoteItem')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "CustomerQuoteItem" (
                    "id"          INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "quoteId"     INTEGER NOT NULL,
                    "productId"   INTEGER,
                    "description" TEXT    NOT NULL,
                    "sku"         TEXT,
                    "hsnCode"     TEXT,
                    "quantity"    REAL    NOT NULL DEFAULT 1,
                    "unit"        TEXT,
                    "rate"        REAL    NOT NULL DEFAULT 0,
                    "discountPercent" REAL NOT NULL DEFAULT 0,
                    "discountAmount"  REAL NOT NULL DEFAULT 0,
                    "taxableAmount"   REAL NOT NULL DEFAULT 0,
                    "gstRate"     REAL    NOT NULL DEFAULT 18,
                    "cgstAmount"  REAL    NOT NULL DEFAULT 0,
                    "sgstAmount"  REAL    NOT NULL DEFAULT 0,
                    "igstAmount"  REAL    NOT NULL DEFAULT 0,
                    "totalAmount" REAL    NOT NULL DEFAULT 0,
                    "sortOrder"   INTEGER NOT NULL DEFAULT 0,
                    CONSTRAINT "CustomerQuoteItem_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "CustomerQuote" ("id") ON DELETE CASCADE
                );
            `);
            console.log('✅ CustomerQuoteItem table created');
        }

        tablesReady = true;
    } catch (e) {
        console.error('CustomerQuote migration error:', e);
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function calcItems(items, placeOfSupply) {
    const isInterState = placeOfSupply && placeOfSupply !== 'Maharashtra';
    let subtotal = 0, totalTax = 0;

    const processed = items.map((item, idx) => {
        const gross = Number(item.quantity) * Number(item.rate);
        const disc = (item.discountPercent || 0) / 100 * gross;
        const taxable = gross - disc;
        const gstRate = Number(item.gstRate) || 0;
        const cgst = isInterState ? 0 : (taxable * gstRate / 2) / 100;
        const sgst = isInterState ? 0 : (taxable * gstRate / 2) / 100;
        const igst = isInterState ? (taxable * gstRate) / 100 : 0;
        const tax = cgst + sgst + igst;
        const total = taxable + tax;

        subtotal += gross;
        totalTax += tax;

        return {
            productId: item.productId || null,
            description: item.description,
            sku: item.sku || null,
            hsnCode: item.hsnCode || null,
            quantity: Number(item.quantity),
            unit: item.unit || null,
            rate: Number(item.rate),
            discountPercent: Number(item.discountPercent) || 0,
            discountAmount: Math.round(disc * 100) / 100,
            taxableAmount: Math.round(taxable * 100) / 100,
            gstRate,
            cgstAmount: Math.round(cgst * 100) / 100,
            sgstAmount: Math.round(sgst * 100) / 100,
            igstAmount: Math.round(igst * 100) / 100,
            totalAmount: Math.round(total * 100) / 100,
            sortOrder: idx,
        };
    });

    const grandTotal = Math.round(subtotal + totalTax);
    return { processed, subtotal: Math.round(subtotal * 100) / 100, totalTax: Math.round(totalTax * 100) / 100, grandTotal };
}

async function fetchQuoteById(id) {
    const rows = await prisma.$queryRawUnsafe(`
        SELECT q.*,
               c.companyName as clientCompanyName, c.gstin as clientGstin,
               c.email as clientEmail, c.phone as clientPhone,
               c.address as clientAddress, c.city as clientCity, c.state as clientState,
               p.name as clientPersonName
        FROM CustomerQuote q
        LEFT JOIN Client c ON c.id = q.clientId
        LEFT JOIN Person p ON p.id = c.personId
        WHERE q.id = ?
    `, id);
    if (!rows.length) return null;

    const row = rows[0];
    const items = await prisma.$queryRawUnsafe(
        `SELECT * FROM CustomerQuoteItem WHERE quoteId = ? ORDER BY sortOrder ASC`, id
    );

    return {
        ...row,
        client: {
            id: row.clientId,
            companyName: row.clientCompanyName,
            gstin: row.clientGstin,
            email: row.clientEmail,
            phone: row.clientPhone,
            address: row.clientAddress,
            city: row.clientCity,
            state: row.clientState,
            person: row.clientPersonName ? { name: row.clientPersonName } : null,
        },
        items,
    };
}

async function getNextQuoteNumber(firmId = 1) {
    const firm = await prisma.firm.findUnique({ where: { id: firmId } });
    const prefix = firm?.quotationPrefix || 'QT-';
    const last = await prisma.$queryRawUnsafe(`SELECT quoteNumber FROM CustomerQuote WHERE (firmId = ? OR firmId IS NULL) ORDER BY id DESC LIMIT 1`, firmId);
    let nextNum = 1;
    if (last.length) {
        const match = last[0].quoteNumber.match(/(\d+)$/);
        if (match) nextNum = parseInt(match[1]) + 1;
    }
    return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

// ── GET /api/quotes/next-number ───────────────────────────────────────────────
router.get('/next-number', async (req, res) => {
    try {
        await ensureTables();
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        const nextNumber = await getNextQuoteNumber(firmId);
        res.json({ nextNumber });
    } catch (e) {
        res.json({ nextNumber: 'QT-0001' });
    }
});

// ── GET /api/quotes ───────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        await ensureTables();
        const { status, search } = req.query;

        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        let whereClause = '(q.firmId = ? OR q.firmId IS NULL)';
        const params = [firmId];

        if (status) { whereClause += ' AND q.status = ?'; params.push(status); }
        if (search) {
            whereClause += ' AND (q.quoteNumber LIKE ? OR c.companyName LIKE ? OR p.name LIKE ?)';
            const s = `%${search}%`;
            params.push(s, s, s);
        }

        const quotes = await prisma.$queryRawUnsafe(`
            SELECT q.*,
                   c.companyName as clientCompanyName, c.gstin as clientGstin,
                   p.name as clientPersonName
            FROM CustomerQuote q
            LEFT JOIN Client c ON c.id = q.clientId
            LEFT JOIN Person p ON p.id = c.personId
            WHERE ${whereClause}
            ORDER BY q.date DESC
        `, ...params);

        res.json(quotes.map(q => ({
            ...q,
            client: {
                id: q.clientId,
                companyName: q.clientCompanyName,
                gstin: q.clientGstin,
                person: q.clientPersonName ? { name: q.clientPersonName } : null,
            },
        })));
    } catch (e) {
        console.error('GET /api/quotes error:', e);
        res.status(500).json({ error: 'Failed to fetch quotes' });
    }
});

// ── GET /api/quotes/:id ───────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
    try {
        await ensureTables();
        const quote = await fetchQuoteById(parseInt(req.params.id));
        if (!quote) return res.status(404).json({ error: 'Quote not found' });
        res.json(quote);
    } catch (e) {
        console.error('GET /api/quotes/:id error:', e);
        res.status(500).json({ error: 'Failed to fetch quote' });
    }
});

// ── POST /api/quotes ──────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
    try {
        await ensureTables();
        const { quoteNumber, date, validUntil, clientId, placeOfSupply, items, notes, terms } = req.body;

        if (!clientId) return res.status(400).json({ error: 'clientId is required' });
        if (!items?.length) return res.status(400).json({ error: 'At least one item is required' });

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');
        const num = quoteNumber || await getNextQuoteNumber(firmId);
        const { processed, subtotal, totalTax, grandTotal } = calcItems(items, placeOfSupply);

        const now = new Date().toISOString();
        await prisma.$executeRawUnsafe(`
            INSERT INTO "CustomerQuote"
              (quoteNumber, date, validUntil, clientId, placeOfSupply, subtotal, totalTax, grandTotal, status, notes, terms, firmId, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT', ?, ?, ?, ?, ?)
        `,
            num,
            date ? new Date(date).toISOString() : now,
            validUntil ? new Date(validUntil).toISOString() : null,
            parseInt(clientId),
            placeOfSupply || null,
            subtotal, totalTax, grandTotal,
            notes || null,
            terms || null,
            firmId,
            now, now
        );

        const created = await prisma.$queryRaw`SELECT * FROM CustomerQuote WHERE quoteNumber = ${num}`;
        const quoteId = created[0].id;

        for (const item of processed) {
            await prisma.$executeRawUnsafe(`
                INSERT INTO "CustomerQuoteItem"
                  (quoteId, productId, description, sku, hsnCode, quantity, unit, rate,
                   discountPercent, discountAmount, taxableAmount, gstRate,
                   cgstAmount, sgstAmount, igstAmount, totalAmount, sortOrder)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
                quoteId, item.productId, item.description, item.sku, item.hsnCode,
                item.quantity, item.unit, item.rate,
                item.discountPercent, item.discountAmount, item.taxableAmount, item.gstRate,
                item.cgstAmount, item.sgstAmount, item.igstAmount, item.totalAmount, item.sortOrder
            );
        }

        const result = await fetchQuoteById(quoteId);
        res.status(201).json(result);
    } catch (e) {
        console.error('POST /api/quotes error:', e);
        if (e.message?.includes('UNIQUE')) return res.status(400).json({ error: 'Quote number already exists' });
        res.status(500).json({ error: 'Failed to create quote' });
    }
});

// ── PATCH /api/quotes/:id/status ──────────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
    try {
        await ensureTables();
        const id = parseInt(req.params.id);
        const { status } = req.body;
        const valid = ['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'CONVERTED'];
        if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

        await prisma.$executeRawUnsafe(
            `UPDATE CustomerQuote SET status = ?, updatedAt = ? WHERE id = ?`,
            status, new Date().toISOString(), id
        );
        const quote = await fetchQuoteById(id);
        res.json(quote);
    } catch (e) {
        res.status(500).json({ error: 'Failed to update status' });
    }
});

// ── POST /api/quotes/:id/convert — Convert to Invoice ─────────────────────────
router.post('/:id/convert', async (req, res) => {
    try {
        await ensureTables();
        const quoteId = parseInt(req.params.id);
        const quote = await fetchQuoteById(quoteId);
        if (!quote) return res.status(404).json({ error: 'Quote not found' });
        if (quote.status === 'CONVERTED') return res.status(400).json({ error: 'Quote already converted' });

        const { date, dueDate } = req.body;

        // Get next invoice number for this firm
        const firmId = quote.firmId || 1;
        const firm = await prisma.firm.findUnique({ where: { id: firmId } });
        const invPrefix = firm?.invoicePrefix || 'INV-';
        const lastInv = await prisma.invoice.findFirst({
            where: { OR: [{ firmId }, { firmId: null }] },
            orderBy: { id: 'desc' },
            select: { invoiceNumber: true }
        });
        let nextInvNum = 1;
        if (lastInv) {
            const m = lastInv.invoiceNumber.match(/(\d+)$/);
            if (m) nextInvNum = parseInt(m[1]) + 1;
        }
        const invoiceNumber = `${invPrefix}${String(nextInvNum).padStart(4, '0')}`;

        const placeOfSupply = quote.placeOfSupply || 'Maharashtra';
        const { processed, subtotal, totalTax, grandTotal } = calcItems(quote.items, placeOfSupply);

        const taxableAmount = processed.reduce((s, i) => s + i.taxableAmount, 0);
        const totalCgst = processed.reduce((s, i) => s + i.cgstAmount, 0);
        const totalSgst = processed.reduce((s, i) => s + i.sgstAmount, 0);
        const totalIgst = processed.reduce((s, i) => s + i.igstAmount, 0);

        const invoice = await prisma.invoice.create({
            data: {
                firmId,
                invoiceNumber,
                date: date ? new Date(date) : new Date(),
                dueDate: dueDate ? new Date(dueDate) : null,
                clientId: quote.clientId,
                placeOfSupply,
                subtotal,
                discountAmount: 0, discountPercent: 0,
                taxableAmount: Math.round(taxableAmount * 100) / 100,
                cgstAmount: Math.round(totalCgst * 100) / 100,
                sgstAmount: Math.round(totalSgst * 100) / 100,
                igstAmount: Math.round(totalIgst * 100) / 100,
                totalTax: Math.round(totalTax * 100) / 100,
                totalAmount: grandTotal,
                roundOff: 0,
                grandTotal,
                balanceDue: grandTotal,
                notes: quote.notes || null,
                terms: quote.terms || null,
                items: {
                    create: processed.map((item, idx) => ({
                        productId: item.productId,
                        description: item.description,
                        sku: item.sku,
                        quantity: item.quantity,
                        unit: item.unit,
                        rate: item.rate,
                        amount: item.quantity * item.rate,
                        discountPercent: item.discountPercent,
                        discountAmount: item.discountAmount,
                        taxableAmount: item.taxableAmount,
                        gstRate: item.gstRate,
                        cgstAmount: item.cgstAmount,
                        sgstAmount: item.sgstAmount,
                        igstAmount: item.igstAmount,
                        totalAmount: item.totalAmount,
                        sortOrder: idx,
                    })),
                },
            },
            include: { items: true, client: { include: { person: true } } },
        });

        // Mark quote as CONVERTED
        await prisma.$executeRawUnsafe(
            `UPDATE CustomerQuote SET status = 'CONVERTED', convertedToInvoiceId = ?, updatedAt = ? WHERE id = ?`,
            invoice.id, new Date().toISOString(), quoteId
        );

        res.json({ invoice, quoteId });
    } catch (e) {
        console.error('POST /api/quotes/:id/convert error:', e);
        if (e.code === 'P2002') return res.status(400).json({ error: 'Invoice number conflict, please retry' });
        res.status(500).json({ error: 'Failed to convert quote to invoice' });
    }
});

// ── DELETE /api/quotes/:id ────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
    try {
        await ensureTables();
        await prisma.$executeRawUnsafe(`DELETE FROM CustomerQuote WHERE id = ?`, parseInt(req.params.id));
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to delete quote' });
    }
});

module.exports = router;
