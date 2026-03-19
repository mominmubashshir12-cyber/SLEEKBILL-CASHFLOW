const express = require('express');
const router = express.Router();
const prisma = require('../db');

// POST /api/flow/record
router.post('/record', async (req, res) => {
    try {
        const {
            type, // "INCOME" | "EXPENSE" | "TRANSFER"
            amount,
            date,
            personId,
            categoryId,
            mode, // "CASH" | "BANK" | "UPI" | "CHEQUE"
            note,
            linkToInvoiceId,
            linkToPurchaseBillId,
            userId
        } = req.body;

        const finalAmount = parseFloat(amount);
        if (isNaN(finalAmount) || finalAmount <= 0) {
            return res.status(400).json({ error: 'Invalid amount' });
        }

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');

        let direction = 'OUT';
        if (type === 'INCOME') direction = 'IN';

        // Find txTypeId based on direction (take the first one that matches)
        const txType = await prisma.txType.findFirst({
            where: { direction }
        });

        if (!txType) {
            return res.status(400).json({ error: `No TxType found for direction ${direction}` });
        }

        const signedAmount = direction === 'OUT' ? -finalAmount : finalAmount;

        // Resolve userId
        let ownerId = userId ? parseInt(userId) : null;
        if (!ownerId) {
            const anyUser = await prisma.user.findFirst();
            ownerId = anyUser ? anyUser.id : 1;
        }

        // 1. Create Transaction (always)
        const transaction = await prisma.transaction.create({
            data: {
                firmId,
                date: new Date(date),
                amount: finalAmount,
                signedAmount,
                txTypeId: txType.id,
                categoryId: categoryId ? parseInt(categoryId) : null,
                personId: personId ? parseInt(personId) : null,
                note: note || '',
                userId: ownerId,
            }
        });

        let payment = null;

        // 2. Create Payment if linked to Invoice or Bill
        if (linkToInvoiceId || linkToPurchaseBillId) {
            // Need clientId. It is passed as personId, but we need the actual clientId
            let clientId = null;
            if (personId) {
                const client = await prisma.client.findFirst({
                    where: { personId: parseInt(personId) }
                });
                if (client) {
                    clientId = client.id;
                }
            }

            if (!clientId) {
                // If we have an invoice, maybe we can get client from it
                if (linkToInvoiceId) {
                    const inv = await prisma.invoice.findUnique({ where: { id: parseInt(linkToInvoiceId) } });
                    if (inv) clientId = inv.clientId;
                } else if (linkToPurchaseBillId) {
                    const bill = await prisma.purchaseBill.findUnique({ where: { id: parseInt(linkToPurchaseBillId) } });
                    if (bill) clientId = bill.clientId;
                }
            }

            if (!clientId) {
                return res.status(400).json({ error: 'Unable to determine client for payment.' });
            }

            payment = await prisma.payment.create({
                data: {
                    firmId,
                    date: new Date(date),
                    amount: finalAmount,
                    clientId: clientId,
                    invoiceId: linkToInvoiceId ? parseInt(linkToInvoiceId) : null,
                    purchaseBillId: linkToPurchaseBillId ? parseInt(linkToPurchaseBillId) : null,
                    type: type === 'INCOME' ? 'RECEIVED' : 'MADE',
                    mode: mode || 'CASH',
                    note: note || '',
                    transactionId: transaction.id
                }
            });

            // Update Invoice or Bill amounts
            if (linkToInvoiceId) {
                const inv = await prisma.invoice.findUnique({ where: { id: parseInt(linkToInvoiceId) } });
                const newPaid = (inv.amountPaid || 0) + finalAmount;
                const newBalance = inv.grandTotal - newPaid;
                await prisma.invoice.update({
                    where: { id: parseInt(linkToInvoiceId) },
                    data: {
                        amountPaid: newPaid,
                        balanceDue: newBalance,
                        status: newBalance <= 0 ? 'PAID' : (newPaid > 0 ? 'PARTIALLY_PAID' : 'UNPAID')
                    }
                });
            } else if (linkToPurchaseBillId) {
                const bill = await prisma.purchaseBill.findUnique({ where: { id: parseInt(linkToPurchaseBillId) } });
                const newPaid = (bill.amountPaid || 0) + finalAmount;
                const newBalance = bill.grandTotal - newPaid;
                await prisma.purchaseBill.update({
                    where: { id: parseInt(linkToPurchaseBillId) },
                    data: {
                        amountPaid: newPaid,
                        balanceDue: newBalance,
                        status: newBalance <= 0 ? 'PAID' : (newPaid > 0 ? 'PARTIALLY_PAID' : 'UNPAID')
                    }
                });
            }
        }

        res.json({ success: true, transaction, payment });
    } catch (error) {
        console.error('Flow record error:', error);
        res.status(500).json({ error: 'Failed to record flow', details: error.message });
    }
});

module.exports = router;
