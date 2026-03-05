const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// GET /api/purchase-bills
router.get('/', async (req, res) => {
    try {
        const { status, clientId, startDate, endDate } = req.query;
        const where = {};
        if (status) {
            where.status = status.includes(',') ? { in: status.split(',') } : status;
        }
        if (clientId) where.clientId = parseInt(clientId);
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }

        const bills = await prisma.purchaseBill.findMany({
            where,
            include: {
                client: { include: { person: true } },
                items: true,
            },
            orderBy: { date: 'desc' }
        });
        res.json(bills);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch purchase bills' });
    }
});

// GET /api/purchase-bills/:id - Single bill with full details
router.get('/:id', async (req, res) => {
    try {
        const bill = await prisma.purchaseBill.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                client: { include: { person: true } },
                items: { include: { product: true }, orderBy: { sortOrder: 'asc' } },
                payments: { orderBy: { date: 'desc' } },
            }
        });
        if (!bill) return res.status(404).json({ error: 'Purchase bill not found' });
        res.json(bill);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch purchase bill' });
    }
});


// POST /api/purchase-bills - Create purchase bill (stock IN)
router.post('/', async (req, res) => {
    try {
        const { billNumber, vendorBillNo, date, dueDate, clientId, items, notes } = req.body;

        const processedItems = items.map((item, index) => {
            const amount = item.quantity * item.rate;
            const gstRate = item.gstRate || 0;
            const taxAmount = (amount * gstRate) / 100;
            return {
                productId: item.productId || null,
                description: item.description,
                sku: item.sku || null,
                quantity: item.quantity,
                unit: item.unit || null,
                rate: item.rate,
                amount,
                gstRate,
                cgstAmount: Math.round((taxAmount / 2) * 100) / 100,
                sgstAmount: Math.round((taxAmount / 2) * 100) / 100,
                igstAmount: 0,
                totalAmount: Math.round((amount + taxAmount) * 100) / 100,
                sortOrder: index,
            };
        });

        const subtotal = processedItems.reduce((sum, i) => sum + i.amount, 0);
        const totalTax = processedItems.reduce((sum, i) => sum + i.cgstAmount + i.sgstAmount, 0);
        const grandTotal = Math.round(subtotal + totalTax);

        const bill = await prisma.$transaction(async (tx) => {
            const pb = await tx.purchaseBill.create({
                data: {
                    billNumber,
                    vendorBillNo,
                    date: new Date(date),
                    dueDate: dueDate ? new Date(dueDate) : null,
                    clientId,
                    subtotal,
                    taxableAmount: subtotal,
                    cgstAmount: processedItems.reduce((s, i) => s + i.cgstAmount, 0),
                    sgstAmount: processedItems.reduce((s, i) => s + i.sgstAmount, 0),
                    totalTax,
                    totalAmount: subtotal + totalTax,
                    grandTotal,
                    balanceDue: grandTotal,
                    notes,
                    items: { create: processedItems }
                },
                include: { items: true, client: true }
            });

            // Update product stock (increase for purchases)
            for (const item of processedItems) {
                if (item.productId) {
                    await tx.product.update({
                        where: { id: item.productId },
                        data: { currentStock: { increment: item.quantity } }
                    });
                    await tx.stockMovement.create({
                        data: {
                            productId: item.productId,
                            type: 'IN',
                            quantity: item.quantity,
                            reference: billNumber,
                            referenceId: pb.id,
                            note: `Purchased via Bill ${billNumber}`
                        }
                    });
                }
            }

            return pb;
        });

        res.status(201).json(bill);
    } catch (error) {
        console.error('Error creating purchase bill:', error);
        res.status(500).json({ error: 'Failed to create purchase bill' });
    }
});

// POST /api/purchase-bills/:id/record-payment
router.post('/:id/record-payment', async (req, res) => {
    try {
        const billId = parseInt(req.params.id);
        const { amount, date, mode, reference, note } = req.body;

        const bill = await prisma.purchaseBill.findUnique({
            where: { id: billId },
            include: { client: { include: { person: true } } }
        });
        if (!bill) return res.status(404).json({ error: 'Purchase bill not found' });

        const newPaid = bill.amountPaid + amount;
        const newBalance = bill.grandTotal - newPaid;

        const result = await prisma.$transaction(async (tx) => {
            const payment = await tx.payment.create({
                data: {
                    date: new Date(date || new Date()),
                    amount,
                    clientId: bill.clientId,
                    purchaseBillId: billId,
                    type: 'MADE',
                    mode: mode || 'CASH',
                    reference, note,
                }
            });

            await tx.purchaseBill.update({
                where: { id: billId },
                data: {
                    amountPaid: newPaid,
                    balanceDue: Math.max(0, newBalance),
                    status: newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID',
                }
            });

            // Create CashFlow Transaction (OUT)
            let txType = await tx.txType.findFirst({ where: { name: 'Purchase', direction: 'OUT' } });
            if (!txType) {
                txType = await tx.txType.findFirst({ where: { direction: 'OUT' } });
            }

            if (txType) {
                const personName = bill.client?.person?.name || bill.client?.companyName;
                let person = personName ? await tx.person.findUnique({ where: { name: personName } }) : null;

                let category = await tx.category.findFirst({ where: { name: 'Purchases' } });
                if (!category) category = await tx.category.create({ data: { name: 'Purchases' } });

                const adminUser = await tx.user.findFirst({ where: { role: 'ADMIN' } }) || await tx.user.findFirst();

                await tx.transaction.create({
                    data: {
                        date: new Date(date || new Date()),
                        amount,
                        signedAmount: -amount, // Negative for OUT
                        txTypeId: txType.id,
                        personId: person?.id || null,
                        categoryId: category.id,
                        userId: adminUser.id,
                        note: `Payment for Purchase Bill ${bill.billNumber}`,
                    }
                });
            }

            return { payment };
        });

        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to record payment' });
    }
});

module.exports = router;
