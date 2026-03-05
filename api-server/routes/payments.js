/**
 * Unified Payments API
 * Registered as: /api/payments
 */

const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ── GET / ─────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const { type, clientId, startDate, endDate } = req.query;

        const where = {};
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
