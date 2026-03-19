const express = require('express');
const router = express.Router();
const prisma = require('../db');

// GET /api/firms — list all firms
router.get('/', async (req, res) => {
    try {
        const firms = await prisma.firm.findMany({
            orderBy: { createdAt: 'asc' }
        });
        res.json(firms);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch firms: ' + e.message });
    }
});

// GET /api/firms/:id — get firm details
router.get('/:id', async (req, res) => {
    try {
        const firm = await prisma.firm.findUnique({
            where: { id: parseInt(req.params.id) }
        });
        if (!firm) return res.status(404).json({ error: 'Firm not found' });
        res.json(firm);
    } catch (e) {
        res.status(500).json({ error: 'Failed to fetch firm: ' + e.message });
    }
});

// POST /api/firms — create new firm
router.post('/', async (req, res) => {
    try {
        const {
            name, code, businessName, gstin, pan, phone, email,
            address, city, state, pincode,
            bankName, accountNumber, ifsc, upiId,
            invoicePrefix, purchaseBillPrefix, quotationPrefix,
            challanPrefix, creditNotePrefix, debitNotePrefix,
            invoiceTerms
        } = req.body;

        if (!name || !code) {
            return res.status(400).json({ error: 'Name and code are required' });
        }

        const firm = await prisma.firm.create({
            data: {
                name,
                code: code.toUpperCase(),
                businessName: businessName || name,
                gstin, pan, phone, email,
                address, city, state, pincode,
                bankName, accountNumber, ifsc, upiId,
                invoicePrefix: invoicePrefix || `${code.toUpperCase()}-INV-`,
                purchaseBillPrefix: purchaseBillPrefix || `${code.toUpperCase()}-PB-`,
                quotationPrefix: quotationPrefix || `${code.toUpperCase()}-QT-`,
                challanPrefix: challanPrefix || `${code.toUpperCase()}-DC-`,
                creditNotePrefix: creditNotePrefix || `${code.toUpperCase()}-CN-`,
                debitNotePrefix: debitNotePrefix || `${code.toUpperCase()}-DN-`,
                invoiceTerms
            }
        });

        res.status(201).json(firm);
    } catch (e) {
        if (e.code === 'P2002') {
            return res.status(400).json({ error: 'Firm name or code already exists' });
        }
        res.status(500).json({ error: 'Failed to create firm: ' + e.message });
    }
});

// PUT /api/firms/:id — update firm
router.put('/:id', async (req, res) => {
    try {
        const { id, createdAt, updatedAt, isActive, invoices, purchaseBills, quotations, deliveryChallans, creditNotes, debitNotes, payments, transactions, stockMovements, dayLedgers, website, ...updateData } = req.body;

        const firm = await prisma.firm.update({
            where: { id: parseInt(req.params.id) },
            data: updateData
        });
        res.json(firm);
    } catch (e) {
        console.error("Failed to update firm:", e);
        res.status(500).json({ error: 'Failed to update firm: ' + e.message });
    }
});

// DELETE /api/firms/:id — soft delete (deactivate)
router.delete('/:id', async (req, res) => {
    try {
        const firm = await prisma.firm.update({
            where: { id: parseInt(req.params.id) },
            data: { isActive: false }
        });
        res.json({ success: true, firm });
    } catch (e) {
        res.status(500).json({ error: 'Failed to delete firm: ' + e.message });
    }
});

module.exports = router;
