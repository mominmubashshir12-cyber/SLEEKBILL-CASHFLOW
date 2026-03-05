/**
 * GST Reports API
 * Registered as: /api/reports
 */

const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ── GET /api/reports/gstr1 (Sales) ───────────────────────────────────────────
router.get('/gstr1', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let whereClause = '';
        const params = [];

        if (startDate || endDate) {
            whereClause = 'WHERE 1=1';
            if (startDate) {
                whereClause += ' AND date >= ?';
                params.push(new Date(startDate).toISOString());
            }
            if (endDate) {
                whereClause += ' AND date <= ?';
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                params.push(end.toISOString());
            }
        }

        // Exclude cancelled invoices
        if (whereClause) whereClause += " AND status != 'CANCELLED'";
        else whereClause = "WHERE status != 'CANCELLED'";

        // Fetch invoices with client info
        const invoices = await prisma.$queryRawUnsafe(`
            SELECT 
                i.id, i.invoiceNumber, i.date, 
                i.taxableAmount, i.cgstAmount, i.sgstAmount, i.igstAmount, i.grandTotal,
                c.gstin, c.companyName, p.name as personName
            FROM Invoice i
            JOIN Client c ON i.clientId = c.id
            LEFT JOIN Person p ON c.personId = p.id
            ${whereClause}
            ORDER BY i.date ASC
        `, ...params);

        const b2b = [];
        const b2c = [];

        // Note: For actual GSTR-1, credit notes need to be subtracted, 
        // but sticking to standard invoice reporting here per requirements.

        for (const inv of invoices) {
            const row = {
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
                date: inv.date,
                clientName: inv.companyName || inv.personName || 'Unknown',
                gstin: inv.gstin,
                taxable: inv.taxableAmount,
                cgst: inv.cgstAmount,
                sgst: inv.sgstAmount,
                igst: inv.igstAmount,
                total: inv.grandTotal
            };
            if (inv.gstin && inv.gstin.trim() !== '') {
                b2b.push(row);
            } else {
                b2c.push(row);
            }
        }

        res.json({ b2b, b2c });
    } catch (e) {
        console.error('GSTR1 error:', e);
        res.status(500).json({ error: 'Failed to generate GSTR1' });
    }
});

// ── GET /api/reports/gstr3b (Purchase) ───────────────────────────────────────
router.get('/gstr3b', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let whereClause = '';
        const params = [];

        if (startDate || endDate) {
            whereClause = 'WHERE 1=1';
            if (startDate) {
                whereClause += ' AND date >= ?';
                params.push(new Date(startDate).toISOString());
            }
            if (endDate) {
                whereClause += ' AND date <= ?';
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                params.push(end.toISOString());
            }
        }

        const purchases = await prisma.$queryRawUnsafe(`
            SELECT 
                pb.id, pb.billNumber, pb.vendorBillNo, pb.date, 
                pb.taxableAmount, pb.cgstAmount, pb.sgstAmount, pb.igstAmount, pb.grandTotal,
                c.gstin, c.companyName, p.name as personName
            FROM PurchaseBill pb
            JOIN Client c ON pb.clientId = c.id
            LEFT JOIN Person p ON c.personId = p.id
            ${whereClause}
            ORDER BY pb.date ASC
        `, ...params);

        const b2b = [];
        const unregistered = [];

        for (const pb of purchases) {
            const row = {
                id: pb.id,
                billNumber: pb.billNumber,
                vendorBillNo: pb.vendorBillNo,
                date: pb.date,
                clientName: pb.companyName || pb.personName || 'Unknown',
                gstin: pb.gstin,
                taxable: pb.taxableAmount,
                cgst: pb.cgstAmount,
                sgst: pb.sgstAmount,
                igst: pb.igstAmount,
                total: pb.grandTotal
            };
            if (pb.gstin && pb.gstin.trim() !== '') {
                b2b.push(row);
            } else {
                unregistered.push(row);
            }
        }

        // For GSTR-3B Input Tax Credit (ITC)
        res.json({ registered: b2b, unregistered });
    } catch (e) {
        console.error('GSTR3B error:', e);
        res.status(500).json({ error: 'Failed to generate GSTR3B' });
    }
});

// ── GET /api/reports/hsn-summary ──────────────────────────────────────────────
router.get('/hsn-summary', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        // Need to query InvoiceItems joined with Invoice & Product
        let dateWhere = '';
        const params = [];

        if (startDate || endDate) {
            if (startDate) {
                dateWhere += ' AND i.date >= ?';
                params.push(new Date(startDate).toISOString());
            }
            if (endDate) {
                dateWhere += ' AND i.date <= ?';
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                params.push(end.toISOString());
            }
        }

        const items = await prisma.$queryRawUnsafe(`
            SELECT 
                pr.hsnCode, 
                MAX(pr.name) as prodName,
                SUM(ii.quantity) as totalQty,
                MAX(ii.unit) as unit,
                SUM(ii.taxableAmount) as taxable,
                SUM(ii.cgstAmount) as cgst,
                SUM(ii.sgstAmount) as sgst,
                SUM(ii.igstAmount) as igst,
                SUM(ii.totalAmount) as totalAmount
            FROM InvoiceItem ii
            JOIN Invoice i ON ii.invoiceId = i.id
            LEFT JOIN Product pr ON ii.productId = pr.id
            WHERE i.status != 'CANCELLED' ${dateWhere}
            GROUP BY pr.hsnCode
            ORDER BY taxable DESC
        `, ...params);

        // SQLite returns bigint/null issues sometimes, map nicely
        const summary = items.map(item => ({
            hsn: item.hsnCode || '—',
            description: item.prodName || 'Miscellaneous Items',
            qty: item.totalQty || 0,
            unit: item.unit || '-',
            taxable: item.taxable || 0,
            cgst: item.cgst || 0,
            sgst: item.sgst || 0,
            igst: item.igst || 0,
            totalTax: (item.cgst || 0) + (item.sgst || 0) + (item.igst || 0),
            totalAmount: item.totalAmount || 0
        }));

        res.json(summary);
    } catch (e) {
        console.error('HSN Summary error:', e);
        res.status(500).json({ error: 'Failed to generate HSN Summary' });
    }
});

// ── GET /api/reports/outstanding ──────────────────────────────────────────────
router.get('/outstanding', async (req, res) => {
    try {
        // Find clients with balanceDue > 0 from Invoices (Sales side for outstanding)
        const outstanding = await prisma.$queryRaw`
            SELECT 
                c.id, c.companyName, p.name as personName, c.phone,
                SUM(i.grandTotal) as totalInvoiced,
                SUM(i.amountPaid) as totalPaid,
                SUM(i.balanceDue) as outstandingBalance,
                SUM(CASE WHEN i.status = 'OVERDUE' OR (i.dueDate IS NOT NULL AND i.dueDate < CURRENT_TIMESTAMP AND i.balanceDue > 0) THEN i.balanceDue ELSE 0 END) as overdueAmount
            FROM Client c
            JOIN Invoice i ON c.id = i.clientId
            WHERE i.status != 'CANCELLED'
            GROUP BY c.id
            HAVING SUM(i.balanceDue) > 0
            ORDER BY outstandingBalance DESC
        `;

        res.json(outstanding.map(o => ({
            clientId: o.id,
            clientName: o.companyName || o.personName || 'Unknown',
            phone: o.phone || '—',
            totalInvoiced: o.totalInvoiced || 0,
            totalPaid: o.totalPaid || 0,
            outstanding: o.outstandingBalance || 0,
            overdueAmount: o.overdueAmount || 0
        })));
    } catch (e) {
        console.error('Outstanding Report error:', e);
        res.status(500).json({ error: 'Failed to generate Outstanding Report' });
    }
});

// ── GET /api/reports/pnl ──────────────────────────────────────────────────
router.get('/pnl', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        let whereInvoices = "WHERE status != 'CANCELLED'";
        let whereBills = "WHERE status != 'CANCELLED'";
        let whereIn = "WHERE t.direction = 'IN'";
        let whereOut = "WHERE t.direction = 'OUT'";
        const params = [];

        if (startDate || endDate) {
            if (startDate) {
                whereInvoices += ' AND date >= ?';
                whereBills += ' AND date >= ?';
                whereIn += ' AND trx.date >= ?';
                whereOut += ' AND trx.date >= ?';
                params.push(new Date(startDate).toISOString());
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                const endStr = end.toISOString();
                whereInvoices += ' AND date <= ?';
                whereBills += ' AND date <= ?';
                whereIn += ' AND trx.date <= ?';
                whereOut += ' AND trx.date <= ?';
                params.push(endStr);
            }
        }

        // Accrual Basis
        const salesAccrual = await prisma.$queryRawUnsafe(`SELECT SUM(taxableAmount) as sum FROM Invoice ${whereInvoices}`, ...params);
        const purchasesAccrual = await prisma.$queryRawUnsafe(`SELECT SUM(taxableAmount) as sum FROM PurchaseBill ${whereBills}`, ...params);

        // Cash Basis (using Transactions)
        const incomeCash = await prisma.$queryRawUnsafe(`
            SELECT SUM(trx.amount) as sum FROM "Transaction" trx 
            JOIN "TxType" t ON trx.txTypeId = t.id ${whereIn}
        `, ...params);

        const expenseCash = await prisma.$queryRawUnsafe(`
            SELECT SUM(trx.amount) as sum FROM "Transaction" trx 
            JOIN "TxType" t ON trx.txTypeId = t.id ${whereOut}
        `, ...params);

        res.json({
            accrual: {
                income: salesAccrual[0]?.sum || 0,
                expense: purchasesAccrual[0]?.sum || 0,
                profit: (salesAccrual[0]?.sum || 0) - (purchasesAccrual[0]?.sum || 0)
            },
            cash: {
                income: incomeCash[0]?.sum || 0,
                expense: expenseCash[0]?.sum || 0,
                profit: (incomeCash[0]?.sum || 0) - (expenseCash[0]?.sum || 0)
            }
        });
    } catch (e) {
        console.error('PNL error:', e);
        res.status(500).json({ error: 'Failed to generate PNL' });
    }
});

// ── GET /api/reports/ar-ap ────────────────────────────────────────────────
router.get('/ar-ap', async (req, res) => {
    try {
        // Receivables (AR)
        const ar = await prisma.$queryRaw`
            SELECT 
                c.id, c.companyName, p.name as personName,
                SUM(i.grandTotal) as totalInvoiced,
                SUM(i.balanceDue) as outstanding,
                SUM(CASE WHEN i.status = 'OVERDUE' THEN i.balanceDue ELSE 0 END) as overdue
            FROM Client c
            JOIN Invoice i ON c.id = i.clientId
            LEFT JOIN Person p ON c.personId = p.id
            WHERE i.status != 'CANCELLED' AND i.balanceDue > 0
            GROUP BY c.id ORDER BY outstanding DESC
        `;

        // Payables (AP)
        const ap = await prisma.$queryRaw`
            SELECT 
                c.id, c.companyName, p.name as personName,
                SUM(pb.grandTotal) as totalBilled,
                SUM(pb.balanceDue) as outstanding,
                SUM(CASE WHEN pb.status = 'OVERDUE' THEN pb.balanceDue ELSE 0 END) as overdue
            FROM Client c
            JOIN PurchaseBill pb ON c.id = pb.clientId
            LEFT JOIN Person p ON c.personId = p.id
            WHERE pb.status != 'CANCELLED' AND pb.balanceDue > 0
            GROUP BY c.id ORDER BY outstanding DESC
        `;

        res.json({
            ar: ar.map(o => ({
                clientId: o.id,
                name: o.companyName || o.personName || 'Unknown',
                outstanding: o.outstanding || 0,
                overdue: o.overdue || 0
            })),
            ap: ap.map(o => ({
                clientId: o.id,
                name: o.companyName || o.personName || 'Unknown',
                outstanding: o.outstanding || 0,
                overdue: o.overdue || 0
            }))
        });
    } catch (e) {
        console.error('AR/AP error:', e);
        res.status(500).json({ error: 'Failed to generate AR/AP' });
    }
});

// ── GET /api/reports/ledger/:clientId ─────────────────────────────────────
router.get('/ledger/:clientId', async (req, res) => {
    try {
        const { clientId } = req.params;
        const cid = parseInt(clientId);

        const client = await prisma.client.findUnique({
            where: { id: cid },
            include: { person: true }
        });
        if (!client) return res.status(404).json({ error: 'Client not found' });

        const invoices = await prisma.invoice.findMany({
            where: { clientId: cid, status: { not: 'CANCELLED' } },
            select: { id: true, invoiceNumber: true, date: true, grandTotal: true, notes: true }
        });

        const bills = await prisma.purchaseBill.findMany({
            where: { clientId: cid, status: { not: 'CANCELLED' } },
            select: { id: true, billNumber: true, date: true, grandTotal: true, notes: true }
        });

        const payments = await prisma.payment.findMany({
            where: { clientId: cid },
            select: { id: true, reference: true, date: true, amount: true, type: true, note: true }
        });

        // Combine all entries
        let entries = [];
        invoices.forEach(i => entries.push({
            date: i.date,
            type: 'INVOICE',
            ref: i.invoiceNumber,
            debit: i.grandTotal, // They owe us (AR increases)
            credit: 0,
            note: i.notes || ''
        }));
        bills.forEach(b => entries.push({
            date: b.date,
            type: 'BILL',
            ref: b.billNumber,
            debit: 0,
            credit: b.grandTotal, // We owe them (AP increases)
            note: b.notes || ''
        }));
        payments.forEach(p => entries.push({
            date: p.date,
            type: p.type === 'RECEIVED' ? 'PAYMENT_RECEIVED' : 'PAYMENT_MADE',
            ref: p.reference || '-',
            debit: p.type === 'MADE' ? p.amount : 0, // We paid them (AP decreases -> Debit)
            credit: p.type === 'RECEIVED' ? p.amount : 0, // They paid us (AR decreases -> Credit)
            note: p.note || ''
        }));

        // Sort by date ascending
        entries.sort((a, b) => new Date(a.date) - new Date(b.date));

        // Calculate running balance (Debit - Credit)
        // Positive = They owe us (AR)
        // Negative = We owe them (AP)
        let balance = 0;
        entries = entries.map(e => {
            balance += (e.debit - e.credit);
            return { ...e, balance };
        });

        res.json({
            client: {
                id: client.id,
                name: client.companyName || client.person?.name || 'Unknown',
                type: client.type
            },
            closingBalance: balance,
            entries
        });
    } catch (e) {
        console.error('Ledger error:', e);
        res.status(500).json({ error: 'Failed to generate Ledger' });
    }
});

// ── GET /api/reports/inventory-valuation ──────────────────────────────────
router.get('/inventory-valuation', async (req, res) => {
    try {
        // Get all active products with stock
        const products = await prisma.product.findMany({
            where: { isActive: true },
            select: { id: true, name: true, sku: true, currentStock: true, sellingPrice: true, purchasePrice: true }
        });

        let totalValuation = 0;
        let totalPotentialRevenue = 0;

        const evaluated = products.map(p => {
            const qty = Math.max(0, p.currentStock || 0);
            const costValue = qty * (p.purchasePrice || 0);
            const retailValue = qty * (p.sellingPrice || 0);
            totalValuation += costValue;
            totalPotentialRevenue += retailValue;
            return {
                ...p,
                stockQuantity: qty,
                costValue,
                retailValue
            };
        });

        // Top 5 by retail value
        evaluated.sort((a, b) => b.retailValue - a.retailValue);

        res.json({
            totalValuation,
            totalPotentialRevenue,
            topProducts: evaluated.slice(0, 10)
        });
    } catch (e) {
        console.error('Inventory Valuation error:', e);
        res.status(500).json({ error: 'Failed to generate Inventory Valuation' });
    }
});

module.exports = router;
