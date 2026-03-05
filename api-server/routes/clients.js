const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// GET /api/clients - List all clients
router.get('/', async (req, res) => {
    try {
        const { search, type, isActive } = req.query;

        const where = {};
        if (type) where.type = type;
        if (isActive !== undefined) where.isActive = isActive === 'true';
        if (search) {
            where.OR = [
                { companyName: { contains: search } },
                { gstin: { contains: search } },
                { email: { contains: search } },
                { phone: { contains: search } },
                { person: { name: { contains: search } } },
            ];
        }

        const [clients, balanceAgg, invoicedAgg] = await Promise.all([
            prisma.client.findMany({
                where,
                include: {
                    person: true,
                    _count: { select: { invoices: true, purchaseBills: true } }
                },
                orderBy: { createdAt: 'desc' }
            }),
            // Aggregate outstanding balance per client in one query
            prisma.invoice.groupBy({
                by: ['clientId'],
                _sum: { balanceDue: true }
            }),
            // Aggregate total invoiced per client in one query
            prisma.invoice.groupBy({
                by: ['clientId'],
                _sum: { grandTotal: true }
            })
        ]);

        // Build a fast lookup map: clientId → outstanding balance / total invoiced
        const balanceMap = {};
        const invoicedMap = {};

        balanceAgg.forEach(row => {
            balanceMap[row.clientId] = row._sum.balanceDue || 0;
        });
        invoicedAgg.forEach(row => {
            invoicedMap[row.clientId] = row._sum.grandTotal || 0;
        });

        const enriched = clients.map(c => ({
            ...c,
            outstandingBalance: balanceMap[c.id] || 0,
            summary: {
                totalInvoiced: invoicedMap[c.id] || 0
            }
        }));

        res.json(enriched);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch clients' });
    }
});

// GET /api/clients/:id - Get client with summary
router.get('/:id', async (req, res) => {
    try {
        const client = await prisma.client.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                person: true,
                invoices: { orderBy: { date: 'desc' }, take: 20 },
                purchaseBills: { orderBy: { date: 'desc' }, take: 20 },
                payments: { orderBy: { date: 'desc' }, take: 20 },
                creditNotes: true,
                debitNotes: true,
            }
        });
        if (!client) return res.status(404).json({ error: 'Client not found' });

        // Calculate outstanding
        const totalInvoiced = client.invoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
        const totalPaid = client.invoices.reduce((sum, inv) => sum + inv.amountPaid, 0);

        res.json({
            ...client,
            summary: {
                totalInvoiced,
                totalPaid,
                outstanding: totalInvoiced - totalPaid,
                invoiceCount: client.invoices.length,
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch client' });
    }
});

// POST /api/clients - Create client
router.post('/', async (req, res) => {
    try {
        const { name, companyName, gstin, pan, email, phone, address, city, state, pincode, type, billingType } = req.body;

        // Find or create Person
        let person = await prisma.person.findUnique({ where: { name } });
        if (!person) {
            person = await prisma.person.create({ data: { name } });
        }

        const client = await prisma.client.create({
            data: {
                personId: person.id,
                companyName: companyName || name,
                gstin, pan, email, phone, address, city, state, pincode,
                type: type || 'CUSTOMER',
                billingType: billingType || 'GST',
            },
            include: { person: true }
        });

        res.status(201).json(client);
    } catch (error) {
        console.error('Error creating client:', error);
        res.status(500).json({ error: 'Failed to create client' });
    }
});

// PUT /api/clients/:id
router.put('/:id', async (req, res) => {
    try {
        const client = await prisma.client.update({
            where: { id: parseInt(req.params.id) },
            data: req.body,
            include: { person: true }
        });
        res.json(client);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update client' });
    }
});

// GET /api/clients/:id/statement - Account statement
router.get('/:id/statement', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const clientId = parseInt(req.params.id);

        const dateFilter = {};
        if (startDate) dateFilter.gte = new Date(startDate);
        if (endDate) dateFilter.lte = new Date(endDate);

        const [invoices, payments, creditNotes] = await Promise.all([
            prisma.invoice.findMany({
                where: { clientId, ...(startDate || endDate ? { date: dateFilter } : {}) },
                orderBy: { date: 'asc' }
            }),
            prisma.payment.findMany({
                where: { clientId, type: 'RECEIVED', ...(startDate || endDate ? { date: dateFilter } : {}) },
                orderBy: { date: 'asc' }
            }),
            prisma.creditNote.findMany({
                where: { clientId, ...(startDate || endDate ? { date: dateFilter } : {}) },
                orderBy: { date: 'asc' }
            })
        ]);

        // Merge and sort by date
        const statement = [
            ...invoices.map(i => ({ date: i.date, type: 'INVOICE', ref: i.invoiceNumber, debit: i.grandTotal, credit: 0 })),
            ...payments.map(p => ({ date: p.date, type: 'PAYMENT', ref: p.reference || 'Payment', debit: 0, credit: p.amount })),
            ...creditNotes.map(c => ({ date: c.date, type: 'CREDIT_NOTE', ref: c.creditNoteNumber, debit: 0, credit: c.totalAmount })),
        ].sort((a, b) => new Date(a.date) - new Date(b.date));

        // Running balance
        let balance = 0;
        const statementWithBalance = statement.map(entry => {
            balance += entry.debit - entry.credit;
            return { ...entry, balance };
        });

        res.json({ entries: statementWithBalance, closingBalance: balance });
    } catch (error) {
        res.status(500).json({ error: 'Failed to generate statement' });
    }
});

module.exports = router;
