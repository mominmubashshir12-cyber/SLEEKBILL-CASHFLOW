const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// GET /api/products - List all products
router.get('/', async (req, res) => {
    try {
        const { search, isActive, lowStock } = req.query;

        const where = {};
        if (isActive !== undefined) where.isActive = isActive === 'true';
        if (search) {
            where.OR = [
                { name: { contains: search } },
                { sku: { contains: search } },
                { description: { contains: search } },
            ];
        }

        let products = await prisma.product.findMany({
            where,
            orderBy: { name: 'asc' },
            include: {
                _count: { select: { invoiceItems: true, purchaseItems: true } }
            }
        });

        // Filter low stock in JS since SQLite doesn't support column comparison in WHERE
        if (lowStock === 'true') {
            products = products.filter(p => p.currentStock <= p.lowStockAlert);
        }

        res.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

// GET /api/products/dashboard/stats
router.get('/dashboard/stats', async (req, res) => {
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        // Fetch movements
        const movements = await prisma.stockMovement.findMany({
            where: { createdAt: { gte: thirtyDaysAgo } }
        });

        // Group by day for IN vs OUT
        const dailyMovements = {};
        movements.forEach(m => {
            const dateStr = new Date(m.createdAt.getTime() - (m.createdAt.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
            if (!dailyMovements[dateStr]) {
                dailyMovements[dateStr] = { date: dateStr, in: 0, out: 0, dayString: new Date(dateStr).toLocaleDateString('en-US', { day: '2-digit', month: 'short' }) };
            }
            if (m.type === 'IN') dailyMovements[dateStr].in += m.quantity;
            else if (m.type === 'OUT') dailyMovements[dateStr].out += Math.abs(m.quantity);
        });
        const stockMovements = Object.values(dailyMovements).sort((a, b) => a.date.localeCompare(b.date));

        // Top Sellers
        const invoiceItems = await prisma.invoiceItem.groupBy({
            by: ['productId'],
            where: { productId: { not: null } },
            _sum: { quantity: true },
            orderBy: { _sum: { quantity: 'desc' } },
            take: 10
        });

        // Get product names
        const productIds = invoiceItems.map(i => i.productId);
        const productsList = await prisma.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, name: true }
        });

        const topSellers = invoiceItems.map(item => ({
            name: productsList.find(p => p.id === item.productId)?.name || 'Unknown',
            quantity: item._sum.quantity
        }));

        res.json({ stockMovements, topSellers });
    } catch (error) {
        console.error('Error fetching inventory stats:', error);
        res.status(500).json({ error: 'Failed to fetch inventory stats' });
    }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
    try {
        const product = await prisma.product.findUnique({
            where: { id: parseInt(req.params.id) },
            include: {
                stockMovements: { orderBy: { createdAt: 'desc' }, take: 50 },
                invoiceItems: { include: { invoice: { select: { invoiceNumber: true, date: true } } }, take: 20 },
                purchaseItems: { include: { purchaseBill: { select: { billNumber: true, date: true } } }, take: 20 },
            }
        });
        if (!product) return res.status(404).json({ error: 'Product not found' });
        res.json(product);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch product' });
    }
});

// POST /api/products - Create product
router.post('/', async (req, res) => {
    try {
        const { name, sku, description, unit, purchasePrice, sellingPrice, hsnCode, gstRate, openingStock, lowStockAlert } = req.body;

        const product = await prisma.product.create({
            data: {
                name,
                sku: sku || null,
                description: description || null,
                unit: unit || null,
                purchasePrice: purchasePrice || 0,
                sellingPrice: sellingPrice || 0,
                hsnCode: hsnCode || null,
                gstRate: gstRate ?? 18,
                openingStock: openingStock || 0,
                currentStock: openingStock || 0,
                lowStockAlert: lowStockAlert || 0,
            }
        });

        // Create opening stock movement if > 0
        if (openingStock > 0) {
            await prisma.stockMovement.create({
                data: {
                    productId: product.id,
                    type: 'IN',
                    quantity: openingStock,
                    reference: 'Opening Stock',
                    note: 'Initial opening stock'
                }
            });
        }

        res.status(201).json(product);
    } catch (error) {
        if (error.code === 'P2002') {
            return res.status(400).json({ error: 'Product with this name/SKU already exists' });
        }
        res.status(500).json({ error: 'Failed to create product' });
    }
});

// PUT /api/products/:id - Update product
router.put('/:id', async (req, res) => {
    try {
        const product = await prisma.product.update({
            where: { id: parseInt(req.params.id) },
            data: req.body
        });
        res.json(product);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update product' });
    }
});

// DELETE /api/products/:id - Soft delete (deactivate)
router.delete('/:id', async (req, res) => {
    try {
        await prisma.product.update({
            where: { id: parseInt(req.params.id) },
            data: { isActive: false }
        });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

// POST /api/products/:id/adjust-stock - Manual stock adjustment
router.post('/:id/adjust-stock', async (req, res) => {
    try {
        const { quantity, type, note } = req.body; // type: "IN" or "OUT"
        const productId = parseInt(req.params.id);

        const product = await prisma.product.findUnique({ where: { id: productId } });
        if (!product) return res.status(404).json({ error: 'Product not found' });

        const newStock = type === 'IN'
            ? product.currentStock + quantity
            : product.currentStock - quantity;

        const [updatedProduct, movement] = await prisma.$transaction([
            prisma.product.update({
                where: { id: productId },
                data: { currentStock: newStock }
            }),
            prisma.stockMovement.create({
                data: {
                    productId,
                    type: 'ADJUSTMENT',
                    quantity: type === 'IN' ? quantity : -quantity,
                    reference: 'Manual Adjustment',
                    note
                }
            })
        ]);

        res.json({ product: updatedProduct, movement });
    } catch (error) {
        res.status(500).json({ error: 'Failed to adjust stock' });
    }
});

// GET /api/products/reports/low-stock
router.get('/reports/low-stock', async (req, res) => {
    try {
        const products = await prisma.product.findMany({
            where: { isActive: true }
        });
        const lowStock = products.filter(p => p.currentStock <= p.lowStockAlert && p.lowStockAlert > 0);
        res.json(lowStock);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch low stock report' });
    }
});

module.exports = router;
