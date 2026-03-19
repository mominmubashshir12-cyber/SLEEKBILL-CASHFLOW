const express = require('express');
const router = express.Router();
const prisma = require('../db');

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

        const clients = await prisma.client.findMany({
            where,
            include: {
                person: true
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json(clients);
    } catch (error) {
        console.error('Clients API Error:', error.message);
        res.status(500).json({ error: 'Failed to fetch clients', details: error.message });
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
        const { name, companyName, gstin, pan, email, phone, address, city, state, pincode, type, billingType, firmId } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Contact name is required' });
        }

        // Always create a new Person record (name is no longer unique)
        const person = await prisma.person.create({ 
            data: { name: name.trim() } 
        });

        const client = await prisma.client.create({
            data: {
                personId: person.id,
                companyName: companyName || name,
                gstin: gstin || null,
                pan: pan || null,
                email: email || null,
                phone: phone || null,
                address: address || null,
                city: city || null,
                state: state || null,
                pincode: pincode || null,
                type: type || 'CUSTOMER',
                billingType: billingType || 'GST',
                firmId: firmId ? parseInt(firmId) : null,
            },
            include: { person: true }
        });

        res.status(201).json(client);
    } catch (error) {
        console.error('Error creating client:', error);
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'A Client with this company name already exists' });
        }
        res.status(500).json({ error: 'Failed to create client: ' + error.message });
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
