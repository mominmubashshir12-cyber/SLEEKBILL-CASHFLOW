/**
 * Credit Notes API — /api/credit-notes
 * Auto-migrates CreditNote table if missing.
 * When created with an invoiceId, reduces that invoice's balanceDue.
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

        if (!names.includes('CreditNote')) {
            await prisma.$executeRawUnsafe(`
                CREATE TABLE "CreditNote" (
                    "id"               INTEGER  NOT NULL PRIMARY KEY AUTOINCREMENT,
                    "creditNoteNumber" TEXT     NOT NULL UNIQUE,
                    "date"             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "clientId"         INTEGER  NOT NULL,
                    "invoiceId"        INTEGER,
                    "reason"           TEXT,
                    "totalAmount"      REAL     NOT NULL DEFAULT 0,
                    "status"           TEXT     NOT NULL DEFAULT 'ACTIVE',
                    "createdAt"        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    "updatedAt"        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    CONSTRAINT "CreditNote_clientId_fkey"  FOREIGN KEY ("clientId")  REFERENCES "Client"  ("id"),
                    CONSTRAINT "CreditNote_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice" ("id")
                );
            `);
            console.log('✅ CreditNote table created');
        }
        tablesReady = true;
    } catch (e) {
        console.error('CreditNote migration error:', e);
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
async function getNextCnNumber(firmId = 1) {
    const firm = await prisma.firm.findUnique({ where: { id: firmId } });
    const prefix = firm?.creditNotePrefix || 'CN-';
    const last = await prisma.$queryRawUnsafe(`SELECT creditNoteNumber FROM CreditNote WHERE (firmId = ? OR firmId IS NULL) ORDER BY id DESC LIMIT 1`, firmId);
    let next = 1;
    if (last.length) { const m = last[0].creditNoteNumber.match(/(\d+)$/); if (m) next = parseInt(m[1]) + 1; }
    return `${prefix}${String(next).padStart(4, '0')}`;
}

async function fetchList(where = '1=1', args = []) {
    const rows = await prisma.$queryRawUnsafe(`
        SELECT cn.*,
               c.companyName AS clientCompanyName, p.name AS clientPersonName,
               inv.invoiceNumber AS linkedInvoiceNumber
        FROM CreditNote cn
        LEFT JOIN Client  c   ON c.id   = cn.clientId
        LEFT JOIN Person  p   ON p.id   = c.personId
        LEFT JOIN Invoice inv ON inv.id = cn.invoiceId
        WHERE ${where}
        ORDER BY cn.date DESC
    `, ...args);
    return rows.map(r => ({
        ...r,
        client: { id: r.clientId, companyName: r.clientCompanyName, person: r.clientPersonName ? { name: r.clientPersonName } : null },
        invoice: r.invoiceId ? { id: r.invoiceId, invoiceNumber: r.linkedInvoiceNumber } : null,
    }));
}

// ── GET /next-number ──────────────────────────────────────────────────────────
router.get('/next-number', async (req, res) => {
    try {
        await ensureTables();
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        res.json({ nextNumber: await getNextCnNumber(firmId) });
    }
    catch (e) { res.json({ nextNumber: 'CN-0001' }); }
});

// ── GET / ─────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        await ensureTables();
        const { status, clientId, search } = req.query;
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        let where = '(cn.firmId = ? OR cn.firmId IS NULL)'; const args = [firmId];
        if (status) { where += ' AND cn.status = ?'; args.push(status); }
        if (clientId) { where += ' AND cn.clientId = ?'; args.push(parseInt(clientId)); }
        if (search) {
            where += ' AND (cn.creditNoteNumber LIKE ? OR c.companyName LIKE ? OR p.name LIKE ?)';
            const s = `%${search}%`; args.push(s, s, s);
        }
        res.json(await fetchList(where, args));
    } catch (e) {
        console.error('GET /credit-notes error:', e);
        res.status(500).json({ error: 'Failed to fetch credit notes' });
    }
});

// ── GET /:id ──────────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
    try {
        await ensureTables();
        const rows = await fetchList('cn.id = ?', [parseInt(req.params.id)]);
        if (!rows.length) return res.status(404).json({ error: 'Credit note not found' });
        res.json(rows[0]);
    } catch (e) { res.status(500).json({ error: 'Failed to fetch credit note' }); }
});

// ── POST / ───────────────────────────────────────────────────────────────────
router.post('/', async (req, res) => {
    try {
        await ensureTables();
        const { creditNoteNumber, date, clientId, invoiceId, reason, totalAmount } = req.body;
        if (!clientId) return res.status(400).json({ error: 'clientId is required' });
        if (!totalAmount) return res.status(400).json({ error: 'totalAmount is required' });

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');
        const num = creditNoteNumber || await getNextCnNumber(firmId);
        const now = new Date().toISOString();

        await prisma.$executeRawUnsafe(`
            INSERT INTO "CreditNote"
              (creditNoteNumber, date, clientId, invoiceId, reason, totalAmount, status, firmId, createdAt, updatedAt)
            VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?)
        `,
            num,
            date ? new Date(date).toISOString() : now,
            parseInt(clientId),
            invoiceId ? parseInt(invoiceId) : null,
            reason || null,
            parseFloat(totalAmount),
            firmId,
            now, now
        );

        // If linked to invoice, reduce balanceDue
        if (invoiceId) {
            const inv = await prisma.invoice.findUnique({ where: { id: parseInt(invoiceId) } });
            if (inv) {
                const newBalance = Math.max(0, inv.balanceDue - parseFloat(totalAmount));
                const newPaid = inv.grandTotal - newBalance;
                const newStatus = newBalance <= 0 ? 'PAID' : (newPaid > 0 ? 'PARTIALLY_PAID' : inv.status);
                await prisma.invoice.update({
                    where: { id: parseInt(invoiceId) },
                    data: { balanceDue: newBalance, amountPaid: newPaid, status: newStatus },
                });
            }
        }

        const created = await prisma.$queryRaw`SELECT * FROM CreditNote WHERE creditNoteNumber = ${num}`;
        const rows = await fetchList('cn.id = ?', [created[0].id]);
        res.status(201).json(rows[0]);
    } catch (e) {
        console.error('POST /credit-notes error:', e);
        if (e.message?.includes('UNIQUE')) return res.status(400).json({ error: 'Credit note number already exists' });
        res.status(500).json({ error: 'Failed to create credit note' });
    }
});

// ── PATCH /:id/status ─────────────────────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
    try {
        await ensureTables();
        const { status } = req.body;
        if (!['ACTIVE', 'USED', 'CANCELLED'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
        await prisma.$executeRawUnsafe(
            `UPDATE CreditNote SET status = ?, updatedAt = ? WHERE id = ?`,
            status, new Date().toISOString(), parseInt(req.params.id)
        );
        const rows = await fetchList('cn.id = ?', [parseInt(req.params.id)]);
        res.json(rows[0]);
    } catch (e) { res.status(500).json({ error: 'Failed to update status' }); }
});

// ── DELETE /:id ───────────────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
    try {
        await ensureTables();
        await prisma.$executeRawUnsafe(`DELETE FROM CreditNote WHERE id = ?`, parseInt(req.params.id));
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: 'Failed to delete credit note' }); }
});

module.exports = router;
