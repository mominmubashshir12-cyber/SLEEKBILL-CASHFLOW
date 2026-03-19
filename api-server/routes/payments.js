/**
 * Unified Payments API
 * Registered as: /api/payments
 */

const express = require('express');
const router = express.Router();
const prisma = require('../db');

// ── GET / ─────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const { type, clientId, startDate, endDate } = req.query;

        const where = {};
        const firmParam = req.query.firmId || req.headers['x-firm-id'] || '1';
        if (firmParam !== 'ALL') {
            const fid = parseInt(firmParam);
            where.OR = [{ firmId: fid }, { firmId: null }];
        }
        if (type) where.type = type;
        if (clientId) where.clientId = parseInt(clientId);
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }

        const payments = await prisma.payment.findMany({
            where,
            include: {
                client: {
                    select: {
                        id: true,
                        companyName: true,
                        person: { select: { name: true } },
                    }
                },
                invoice: { select: { id: true, invoiceNumber: true } },
                purchaseBill: { select: { id: true, billNumber: true } },
                firm: { select: { id: true, name: true, code: true } },
            },
            orderBy: { date: 'desc' },
        });

        res.json(payments);
    } catch (e) {
        console.error('GET /api/payments error:', e);
        res.status(500).json({ error: 'Failed to fetch payments' });
    }
});

module.exports = router;
