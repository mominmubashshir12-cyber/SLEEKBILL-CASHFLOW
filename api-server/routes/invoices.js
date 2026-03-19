const express = require('express');
const router = express.Router();
const prisma = require('../db');

// GET /api/invoices
router.get('/', async (req, res) => {
    try {
        const { status, clientId, startDate, endDate, search } = req.query;

        const where = {};
        const firmParam = req.query.firmId || req.headers['x-firm-id'] || '1';
        if (firmParam !== 'ALL') {
            const fid = parseInt(firmParam);
            // Include legacy rows where firmId is NULL
            where.AND = [{ OR: [{ firmId: fid }, { firmId: null }] }];
        }
        if (status) {
            where.status = status.includes(',') ? { in: status.split(',') } : status;
        }
        if (clientId) where.clientId = parseInt(clientId);
        if (search) {
            if (!where.AND) where.AND = [];
            where.AND.push({
                OR: [
                    { invoiceNumber: { contains: search } },
                    { client: { companyName: { contains: search } } },
                ]
            });
        }
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }

        const invoices = await prisma.invoice.findMany({
            where,
            include: {
                client: { include: { person: true } },
                items: { include: { product: true } },
                _count: { select: { payments: true } },
                firm: { select: { id: true, name: true, code: true } },
            },
            orderBy: { date: 'desc' }
        });

        res.json(invoices);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch invoices' });
    }
});

// GET /api/invoices/next-number
router.get('/next-number', async (req, res) => {
    try {
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        const firm = await prisma.firm.findUnique({ where: { id: firmId } });
        const prefix = firm?.invoicePrefix || 'INV-';

        const lastInvoice = await prisma.invoice.findFirst({
            where: { OR: [{ firmId }, { firmId: null }] },
            orderBy: { id: 'desc' },
            select: { invoiceNumber: true }
        });

        let nextNum = 1;
        if (lastInvoice) {
            const match = lastInvoice.invoiceNumber.match(/(\d+)$/);
            if (match) nextNum = parseInt(match[1]) + 1;
        }

        res.json({ nextNumber: `${prefix}${String(nextNum).padStart(4, '0')}` });
    } catch (error) {
        res.json({ nextNumber: 'INV-0001' });
    }
});

// GET /api/invoices/:id
router.get('/:id', async (req, res) => {
    try {
        const invoice = await prisma.invoice.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                client: { include: { person: true } },
                items: { include: { product: true }, orderBy: { sortOrder: 'asc' } },
                payments: true,
                creditNotes: true,
            }
        });
        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
        res.json(invoice);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch invoice' });
    }
});

// POST /api/invoices - Create invoice
router.post('/', async (req, res) => {
    try {
        const { invoiceNumber, date, dueDate, clientId, items, notes, terms, placeOfSupply, discountPercent } = req.body;

        // Calculate totals
        let subtotal = 0;
        const processedItems = items.map((item, index) => {
            const amount = item.quantity * item.rate;
            const itemDiscount = (amount * (item.discountPercent || 0)) / 100;
            const taxableAmount = amount - itemDiscount;
            const gstRate = item.gstRate || 0;

            // Determine if intra-state (CGST+SGST) or inter-state (IGST)
            const isInterState = placeOfSupply && placeOfSupply !== 'Maharashtra'; // Adjust based on business state
            const cgstAmount = isInterState ? 0 : (taxableAmount * gstRate / 2) / 100;
            const sgstAmount = isInterState ? 0 : (taxableAmount * gstRate / 2) / 100;
            const igstAmount = isInterState ? (taxableAmount * gstRate) / 100 : 0;
            const totalAmount = taxableAmount + cgstAmount + sgstAmount + igstAmount;

            subtotal += amount;

            return {
                productId: item.productId || null,
                description: item.description,
                sku: item.sku || null,
                quantity: item.quantity,
                unit: item.unit || null,
                rate: item.rate,
                amount,
                discountPercent: item.discountPercent || 0,
                discountAmount: itemDiscount,
                taxableAmount,
                gstRate,
                cgstAmount: Math.round(cgstAmount * 100) / 100,
                sgstAmount: Math.round(sgstAmount * 100) / 100,
                igstAmount: Math.round(igstAmount * 100) / 100,
                totalAmount: Math.round(totalAmount * 100) / 100,
                sortOrder: index,
            };
        });

        const invoiceDiscount = (subtotal * (discountPercent || 0)) / 100;
        const taxableAmount = processedItems.reduce((sum, i) => sum + i.taxableAmount, 0);
        const totalCgst = processedItems.reduce((sum, i) => sum + i.cgstAmount, 0);
        const totalSgst = processedItems.reduce((sum, i) => sum + i.sgstAmount, 0);
        const totalIgst = processedItems.reduce((sum, i) => sum + i.igstAmount, 0);
        const totalTax = totalCgst + totalSgst + totalIgst;
        const totalAmount = taxableAmount + totalTax;
        const roundOff = Math.round(totalAmount) - totalAmount;
        const grandTotal = Math.round(totalAmount);

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');

        const invoice = await prisma.$transaction(async (tx) => {
            // Create invoice
            const inv = await tx.invoice.create({
                data: {
                    firmId,
                    invoiceNumber,
                    date: new Date(date),
                    dueDate: dueDate ? new Date(dueDate) : null,
                    clientId,
                    subtotal,
                    discountAmount: invoiceDiscount,
                    discountPercent: discountPercent || 0,
                    taxableAmount,
                    cgstAmount: Math.round(totalCgst * 100) / 100,
                    sgstAmount: Math.round(totalSgst * 100) / 100,
                    igstAmount: Math.round(totalIgst * 100) / 100,
                    totalTax: Math.round(totalTax * 100) / 100,
                    totalAmount: Math.round(totalAmount * 100) / 100,
                    roundOff: Math.round(roundOff * 100) / 100,
                    grandTotal,
                    balanceDue: grandTotal,
                    notes,
                    terms,
                    placeOfSupply,
                    items: { create: processedItems }
                },
                include: { items: true, client: { include: { person: true } } }
            });

            // Update product stock (reduce for sales)
            for (const item of processedItems) {
                if (item.productId) {
                    await tx.product.update({
                        where: { id: item.productId },
                        data: { currentStock: { decrement: item.quantity } }
                    });
                    await tx.stockMovement.create({
                        data: {
                            firmId,
                            productId: item.productId,
                            type: 'OUT',
                            quantity: -item.quantity,
                            reference: invoiceNumber,
                            referenceId: inv.id,
                            note: `Sold via Invoice ${invoiceNumber}`
                        }
                    });
                }
            }

            return inv;
        });

        res.status(201).json(invoice);
    } catch (error) {
        console.error('Error creating invoice:', error);
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Invoice number already exists' });
        }
        res.status(500).json({ error: 'Failed to create invoice' });
    }
});

// POST /api/invoices/:id/record-payment
router.post('/:id/record-payment', async (req, res) => {
    try {
        const invoiceId = parseInt(req.params.id);
        const { amount, date, mode, reference, note } = req.body;

        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: { client: { include: { person: true } } }
        });
        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

        const firmId = invoice.firmId || 1;

        const newPaid = invoice.amountPaid + amount;
        const newBalance = invoice.grandTotal - newPaid;
        const newStatus = newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID';

        const result = await prisma.$transaction(async (tx) => {
            // Create payment record
            const payment = await tx.payment.create({
                data: {
                    firmId,
                    date: new Date(date || new Date()),
                    amount,
                    clientId: invoice.clientId,
                    invoiceId,
                    type: 'RECEIVED',
                    mode: mode || 'CASH',
                    reference,
                    note,
                }
            });

            // Update invoice status
            await tx.invoice.update({
                where: { id: invoiceId },
                data: {
                    amountPaid: newPaid,
                    balanceDue: Math.max(0, newBalance),
                    status: newStatus,
                }
            });

            // Create CashFlow Transaction (link to existing system!)
            let txType = await tx.txType.findFirst({ where: { name: 'Sale', direction: 'IN' } });
            if (!txType) {
                txType = await tx.txType.findFirst({ where: { direction: 'IN' } });
            }

            if (txType) {
                const personName = invoice.client?.person?.name || invoice.client?.companyName;
                let person = null;
                if (personName) {
                    person = await tx.person.findUnique({ where: { name: personName } });
                }

                let category = await tx.category.findFirst({ where: { name: 'Sales' } });
                if (!category) {
                    category = await tx.category.create({ data: { name: 'Sales' } });
                }

                const adminUser = await tx.user.findFirst({ where: { role: 'ADMIN' } }) || await tx.user.findFirst();

                const transaction = await tx.transaction.create({
                    data: {
                        firmId,
                        date: new Date(date || new Date()),
                        amount,
                        signedAmount: amount, // Positive for IN
                        txTypeId: txType.id,
                        personId: person?.id || null,
                        categoryId: category.id,
                        userId: adminUser.id,
                        note: `Payment for Invoice ${invoice.invoiceNumber}${reference ? ` (Ref: ${reference})` : ''}`,
                    }
                });

                // Link transaction to payment
                await tx.payment.update({
                    where: { id: payment.id },
                    data: { transactionId: transaction.id }
                });

                return { payment, transaction };
            }

            return { payment };
        });

        res.json(result);
    } catch (error) {
        console.error('Error recording payment:', error);
        res.status(500).json({ error: 'Failed to record payment' });
    }
});

// DELETE /api/invoices/:id
router.delete('/:id', async (req, res) => {
    try {
        const invoiceId = parseInt(req.params.id);

        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: { items: true }
        });

        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

        await prisma.$transaction(async (tx) => {
            // Restore product stock (increase for deleted sales)
            for (const item of invoice.items) {
                if (item.productId) {
                    await tx.product.update({
                        where: { id: item.productId },
                        data: { currentStock: { increment: item.quantity } }
                    });
                    await tx.stockMovement.create({
                        data: {
                            firmId: invoice.firmId,
                            productId: item.productId,
                            type: 'IN', // Reverted OUT
                            quantity: item.quantity,
                            reference: invoice.invoiceNumber,
                            referenceId: invoice.id,
                            note: `Stock restored due to deleted Invoice ${invoice.invoiceNumber}`
                        }
                    });
                }
            }

            // Delete the invoice (cascade deletes items)
            await tx.invoice.delete({
                where: { id: invoiceId }
            });
        });

        res.json({ success: true });
    } catch (error) {
        console.error('Error deleting invoice:', error);
        res.status(500).json({ error: 'Failed to delete invoice' });
    }
});

module.exports = router;
