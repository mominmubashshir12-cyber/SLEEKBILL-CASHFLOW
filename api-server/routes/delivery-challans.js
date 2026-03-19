/**
 * Delivery Challans API
 * Registered as: /api/delivery-challans
 *
 * Uses raw SQL with auto-migration to avoid issues with DB state.
 * Tables: DeliveryChallan, DeliveryChallanItem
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

        if (!names.includes('DeliveryChallan')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "DeliveryChallan" (
                    "id"                     INTEGER  NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "challanNumber"          TEXT     NOT NULL UNIQUE,
                    "date"                   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "clientId"               INTEGER  NOT NULL,
                    "status"                 TEXT     NOT NULL DEFAULT 'PENDING',
                    "convertedToInvoiceId"   INTEGER,
                    "notes"                  TEXT,
                    "vehicleNo"              TEXT,
                    "transporterName"        TEXT,
                    "createdAt"              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "updatedAt"              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT "DeliveryChallan_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id")
                );
            `);
            console.log('✅ DeliveryChallan table created');
        }

        if (!names.includes('DeliveryChallanItem')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "DeliveryChallanItem" (
                    "id"                  INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "deliveryChallanId"   INTEGER NOT NULL,
                    "description"         TEXT    NOT NULL,
                    "quantity"            REAL    NOT NULL DEFAULT 1,
                    "unit"                TEXT,
                    "sortOrder"           INTEGER NOT NULL DEFAULT 0,
                    CONSTRAINT "DeliveryChallanItem_deliveryChallanId_fkey"
                        FOREIGN KEY ("deliveryChallanId") REFERENCES "DeliveryChallan" ("id") ON DELETE CASCADE
                );
            `);
            console.log('✅ DeliveryChallanItem table created');
        }

        tablesReady = true;
    } catch (e) {
        console.error('DeliveryChallan migration error:', e);
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
async function fetchChallanById(id) {
    const rows = await prisma.$queryRawUnsafe(`
        SELECT dc.*,
               c.companyName AS clientCompanyName, c.gstin AS clientGstin,
               c.email AS clientEmail, c.phone AS clientPhone,
               c.address AS clientAddress, c.city AS clientCity, c.state AS clientState,
               p.name AS clientPersonName
        FROM DeliveryChallan dc
        LEFT JOIN Client c ON c.id = dc.clientId
        LEFT JOIN Person p ON p.id = c.personId
        WHERE dc.id = ?
    `, id);
    if (!rows.length) return null;

    const row = rows[0];
    const items = await prisma.$queryRawUnsafe(
        `SELECT * FROM DeliveryChallanItem WHERE deliveryChallanId = ? ORDER BY sortOrder ASC`, id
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

async function getNextChallanNumber(firmId = 1) {
    const firm = await prisma.firm.findUnique({ where: { id: firmId } });
    const prefix = firm?.challanPrefix || 'DC-';
    const last = await prisma.$queryRawUnsafe(`SELECT challanNumber FROM DeliveryChallan WHERE (firmId = ? OR firmId IS NULL) ORDER BY id DESC LIMIT 1`, firmId);
    let nextNum = 1;
    if (last.length) {
        const match = last[0].challanNumber.match(/(\d+)$/);
        if (match) nextNum = parseInt(match[1]) + 1;
    }
    return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

// ── GET /next-number ──────────────────────────────────────────────────────────
router.get('/next-number', async (req, res) => {
    try {
        await ensureTables();
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        res.json({ nextNumber: await getNextChallanNumber(firmId) });
    } catch (e) {
        res.json({ nextNumber: 'DC-0001' });
    }
});

// ── GET / ─────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        await ensureTables();
        const { status, search } = req.query;

        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        let where = '(dc.firmId = ? OR dc.firmId IS NULL)';
        const args = [firmId];
        if (status) { where += ' AND dc.status = ?'; args.push(status); }
        if (search) {
            where += ' AND (dc.challanNumber LIKE ? OR c.companyName LIKE ? OR p.name LIKE ?)';
            const s = `%${search}%`;
            args.push(s, s, s);
        }

        const rows = await prisma.$queryRawUnsafe(`
            SELECT dc.*,
                   c.companyName AS clientCompanyName,
                   p.name        AS clientPersonName
            FROM DeliveryChallan dc
            LEFT JOIN Client c ON c.id = dc.clientId
            LEFT JOIN Person p ON p.id = c.personId
            WHERE ${where}
            ORDER BY dc.date DESC
        `, ...args);

        res.json(rows.map(dc => ({
            ...dc,
            client: {
                id: dc.clientId,
                companyName: dc.clientCompanyName,
                person: dc.clientPersonName ? { name: dc.clientPersonName } : null,
            },
        })));
    } catch (e) {
        console.error('GET /delivery-challans error:', e);
        res.status(500).json({ error: 'Failed to fetch delivery challans' });
    }
});

// ── GET /:id ──────────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
    try {
        await ensureTables();
        const challan = await fetchChallanById(parseInt(req.params.id));
        if (!challan) return res.status(404).json({ error: 'Delivery challan not found' });
        res.json(challan);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch delivery challan' });
    }
});

// ── POST / ────────────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
    try {
        await ensureTables();
        const { challanNumber, date, clientId, items, notes, vehicleNo, transporterName } = req.body;

        if (!clientId) return res.status(400).json({ error: 'clientId is required' });
        if (!items?.length) return res.status(400).json({ error: 'At least one item is required' });

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');
        const num = challanNumber || await getNextChallanNumber(firmId);
        const now = new Date().toISOString();

        await prisma.$executeRawUnsafe(`
            INSERT INTO "DeliveryChallan"
              (challanNumber, date, clientId, status, notes, vehicleNo, transporterName, firmId, createdAt, updatedAt)
            VALUES (?, ?, ?, 'PENDING', ?, ?, ?, ?, ?, ?)
        `,
            num,
            date ? new Date(date).toISOString() : now,
            parseInt(clientId),
            notes || null,
            vehicleNo || null,
            transporterName || null,
            firmId,
            now, now
        );

        const created = await prisma.$queryRaw`SELECT * FROM DeliveryChallan WHERE challanNumber = ${num}`;
        const challanId = created[0].id;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            await prisma.$executeRawUnsafe(`
                INSERT INTO "DeliveryChallanItem" (deliveryChallanId, description, quantity, unit, sortOrder)
                VALUES (?, ?, ?, ?, ?)
            `, challanId, item.description, Number(item.quantity), item.unit || null, i);
        }

        const result = await fetchChallanById(challanId);
        res.status(201).json(result);
    } catch (e) {
        console.error('POST /delivery-challans error:', e);
        if (e.message?.includes('UNIQUE')) return res.status(400).json({ error: 'Challan number already exists' });
        res.status(500).json({ error: 'Failed to create delivery challan' });
    }
});

// ── PATCH /:id/status ─────────────────────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
    try {
        await ensureTables();
        const id = parseInt(req.params.id);
        const { status } = req.body;
        const valid = ['PENDING', 'DELIVERED', 'INVOICED'];
        if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });

        await prisma.$executeRawUnsafe(
            `UPDATE DeliveryChallan SET status = ?, updatedAt = ? WHERE id = ?`,
            status, new Date().toISOString(), id
        );
        res.json(await fetchChallanById(id));
    } catch (e) {
        res.status(500).json({ error: 'Failed to update status' });
    }
});

// ── POST /:id/convert — Convert to Invoice ────────────────────────────────────
router.post('/:id/convert', async (req, res) => {
    try {
        await ensureTables();
        const challanId = parseInt(req.params.id);
        const challan = await fetchChallanById(challanId);
        if (!challan) return res.status(404).json({ error: 'Delivery challan not found' });
        if (challan.status === 'INVOICED') return res.status(400).json({ error: 'Challan already invoiced' });

        const { date, dueDate, placeOfSupply } = req.body;

        // Get next invoice number for this firm
        const firmId = challan.firmId || 1;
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

        // Create invoice with items (no pricing — rate = 0, totals = 0)
        const invoice = await prisma.invoice.create({
            data: {
                firmId,
                invoiceNumber,
                date: date ? new Date(date) : new Date(),
                dueDate: dueDate ? new Date(dueDate) : null,
                clientId: challan.clientId,
                placeOfSupply: placeOfSupply || null,
                subtotal: 0, discountAmount: 0, discountPercent: 0,
                taxableAmount: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0,
                totalTax: 0, totalAmount: 0, roundOff: 0, grandTotal: 0, balanceDue: 0,
                notes: challan.notes || null,
                items: {
                    create: challan.items.map((item, idx) => ({
                        description: item.description,
                        quantity: Number(item.quantity),
                        unit: item.unit || null,
                        rate: 0,
                        amount: 0,
                        taxableAmount: 0,
                        gstRate: 0,
                        cgstAmount: 0,
                        sgstAmount: 0,
                        igstAmount: 0,
                        totalAmount: 0,
                        sortOrder: idx,
                    })),
                },
            },
            include: { items: true },
        });

        // Mark challan as INVOICED
        await prisma.$executeRawUnsafe(
            `UPDATE DeliveryChallan SET status = 'INVOICED', convertedToInvoiceId = ?, updatedAt = ? WHERE id = ?`,
            invoice.id, new Date().toISOString(), challanId
        );

        res.json({ invoice, challanId });
    } catch (e) {
        console.error('POST /delivery-challans/:id/convert error:', e);
        if (e.code === 'P2002') return res.status(400).json({ error: 'Invoice number conflict, please retry' });
        res.status(500).json({ error: 'Failed to convert challan to invoice' });
    }
});

// ── DELETE /:id ───────────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
    try {
        await ensureTables();
        await prisma.$executeRawUnsafe(`DELETE FROM DeliveryChallan WHERE id = ?`, parseInt(req.params.id));
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: 'Failed to delete delivery challan' });
    }
});

module.exports = router;
