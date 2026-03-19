/**
 * Debit Notes API — /api/debit-notes
 * Auto-migrates DebitNote table if missing.
 * When created with a purchaseBillId, reduces that bill's balanceDue.
 */

const express = require('express');
const router = express.Router();
const prisma = require('../db');

let tablesReady = false;
async function ensureTables() {
    if (tablesReady) return;
    try {
        const tables = await prisma.$queryRaw`SELECT name FROM sqlite_master WHERE type='table';`;
        const names = tables.map(t => t.name);

        if (!names.includes('DebitNote')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "DebitNote" (
                    "id"              INTEGER  NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "debitNoteNumber" TEXT     NOT NULL UNIQUE,
                    "date"            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "clientId"        INTEGER  NOT NULL,
                    "purchaseBillId"  INTEGER,
                    "reason"          TEXT,
                    "totalAmount"     REAL     NOT NULL DEFAULT 0,
                    "status"          TEXT     NOT NULL DEFAULT 'ACTIVE',
                    "createdAt"       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "updatedAt"       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT "DebitNote_clientId_fkey"       FOREIGN KEY ("clientId")       REFERENCES "Client"       ("id"),
                    CONSTRAINT "DebitNote_purchaseBillId_fkey" FOREIGN KEY ("purchaseBillId") REFERENCES "PurchaseBill" ("id")
                );
            `);
            console.log('✅ DebitNote table created');
        }
        tablesReady = true;
    } catch (e) {
        console.error('DebitNote migration error:', e);
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
async function getNextDnNumber(firmId = 1) {
    const firm = await prisma.firm.findUnique({ where: { id: firmId } });
    const prefix = firm?.debitNotePrefix || 'DN-';
    const last = await prisma.$queryRawUnsafe(`SELECT debitNoteNumber FROM DebitNote WHERE (firmId = ? OR firmId IS NULL) ORDER BY id DESC LIMIT 1`, firmId);
    let next = 1;
    if (last.length) { const m = last[0].debitNoteNumber.match(/(\d+)$/); if (m) next = parseInt(m[1]) + 1; }
    return `${prefix}${String(next).padStart(4, '0')}`;
}

async function fetchList(where = '1=1', args = []) {
    const rows = await prisma.$queryRawUnsafe(`
        SELECT dn.*,
               c.companyName  AS clientCompanyName, p.name AS clientPersonName,
               pb.billNumber  AS linkedBillNumber
        FROM DebitNote dn
        LEFT JOIN Client      c  ON c.id  = dn.clientId
        LEFT JOIN Person      p  ON p.id  = c.personId
        LEFT JOIN PurchaseBill pb ON pb.id = dn.purchaseBillId
        WHERE ${where}
        ORDER BY dn.date DESC
    `, ...args);
    return rows.map(r => ({
        ...r,
        client: { id: r.clientId, companyName: r.clientCompanyName, person: r.clientPersonName ? { name: r.clientPersonName } : null },
        purchaseBill: r.purchaseBillId ? { id: r.purchaseBillId, billNumber: r.linkedBillNumber } : null,
    }));
}

// ── GET /next-number ──────────────────────────────────────────────────────────
router.get('/next-number', async (req, res) => {
    try {
        await ensureTables();
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        res.json({ nextNumber: await getNextDnNumber(firmId) });
    }
    catch (e) { res.json({ nextNumber: 'DN-0001' }); }
});

// ── GET / ─────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        await ensureTables();
        const { status, clientId, search } = req.query;
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        let where = '(dn.firmId = ? OR dn.firmId IS NULL)'; const args = [firmId];
        if (status) { where += ' AND dn.status = ?'; args.push(status); }
        if (clientId) { where += ' AND dn.clientId = ?'; args.push(parseInt(clientId)); }
        if (search) {
            where += ' AND (dn.debitNoteNumber LIKE ? OR c.companyName LIKE ? OR p.name LIKE ?)';
            const s = `%${search}%`; args.push(s, s, s);
        }
        res.json(await fetchList(where, args));
    } catch (e) {
        console.error('GET /debit-notes error:', e);
        res.status(500).json({ error: 'Failed to fetch debit notes' });
    }
});

// ── GET /:id ──────────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
    try {
        await ensureTables();
        const rows = await fetchList('dn.id = ?', [parseInt(req.params.id)]);
        if (!rows.length) return res.status(404).json({ error: 'Debit note not found' });
        res.json(rows[0]);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch debit note' }); }
});

// ── POST / ────────────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
    try {
        await ensureTables();
        const { debitNoteNumber, date, clientId, purchaseBillId, reason, totalAmount } = req.body;
        if (!clientId) return res.status(400).json({ error: 'clientId is required' });
        if (!totalAmount) return res.status(400).json({ error: 'totalAmount is required' });

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');
        const num = debitNoteNumber || await getNextDnNumber(firmId);
        const now = new Date().toISOString();

        await prisma.$executeRawUnsafe(`
            INSERT INTO "DebitNote"
              (debitNoteNumber, date, clientId, purchaseBillId, reason, totalAmount, status, firmId, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?)
        `,
            num,
            date ? new Date(date).toISOString() : now,
            parseInt(clientId),
            purchaseBillId ? parseInt(purchaseBillId) : null,
            reason || null,
            parseFloat(totalAmount),
            firmId,
            now, now
        );

        // If linked to purchase bill, reduce its balanceDue
        if (purchaseBillId) {
            const bill = await prisma.purchaseBill.findUnique({ where: { id: parseInt(purchaseBillId) } });
            if (bill) {
                const newBalance = Math.max(0, bill.balanceDue - parseFloat(totalAmount));
                const newPaid = bill.grandTotal - newBalance;
                const newStatus = newBalance <= 0 ? 'PAID' : (newPaid > 0 ? 'PARTIALLY_PAID' : bill.status);
                await prisma.purchaseBill.update({
                    where: { id: parseInt(purchaseBillId) },
                    data: { balanceDue: newBalance, amountPaid: newPaid, status: newStatus },
                });
            }
        }

        const created = await prisma.$queryRaw`SELECT * FROM DebitNote WHERE debitNoteNumber = ${num}`;
        const rows = await fetchList('dn.id = ?', [created[0].id]);
        res.status(201).json(rows[0]);
    } catch (e) {
        console.error('POST /debit-notes error:', e);
        if (e.message?.includes('UNIQUE')) return res.status(400).json({ error: 'Debit note number already exists' });
        res.status(500).json({ error: 'Failed to create debit note' });
    }
});

// ── PATCH /:id/status ─────────────────────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
    try {
        await ensureTables();
        const { status } = req.body;
        if (!['ACTIVE', 'USED', 'CANCELLED'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
        await prisma.$executeRawUnsafe(
            `UPDATE DebitNote SET status = ?, updatedAt = ? WHERE id = ?`,
            status, new Date().toISOString(), parseInt(req.params.id)
        );
        const rows = await fetchList('dn.id = ?', [parseInt(req.params.id)]);
        res.json(rows[0]);
    } catch (e) { res.status(500).json({ error: 'Failed to update status' }); }
});

// ── DELETE /:id ───────────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
    try {
        await ensureTables();
        await prisma.$executeRawUnsafe(`DELETE FROM DebitNote WHERE id = ?`, parseInt(req.params.id));
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Failed to delete debit note' }); }
});

module.exports = router;
