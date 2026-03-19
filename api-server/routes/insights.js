const express = require('express');
const router = express.Router();
const prisma = require('../db');

// GET /api/insights/full
router.get('/full', async (req, res) => {
    try {
        const now = new Date();
        const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 35, 1);

        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        console.log('[insights] Using DATABASE_URL:', process.env.DATABASE_URL);

        // Accept both firmId=N AND firmId IS NULL (legacy pre-firm data)
        const firmWhere = { OR: [{ firmId }, { firmId: null }] };

        const results = await Promise.allSettled([
            prisma.invoice.findMany({
                where: { date: { gte: twelveMonthsAgo }, ...firmWhere },
                include: {
                    client: { select: { id: true, companyName: true, person: { select: { name: true } } } },
                    items: { include: { product: { select: { id: true, name: true, currentStock: true, purchasePrice: true } } } },
                    payments: { select: { amount: true, date: true } }
                },
                orderBy: { date: 'desc' }
            }),
            prisma.purchaseBill.findMany({
                where: { date: { gte: twelveMonthsAgo }, ...firmWhere },
                include: {
                    client: { select: { id: true, companyName: true, person: { select: { name: true } } } }
                },
                orderBy: { date: 'desc' }
            }),
            prisma.product.findMany({ where: { isActive: true } }),
            prisma.transaction.findMany({
                where: { date: { gte: twelveMonthsAgo }, ...firmWhere },
                include: { txType: { select: { direction: true } } },
                orderBy: { date: 'desc' }
            })
        ]);

        const invoices = results[0].status === 'fulfilled' ? results[0].value : [];
        const purchaseBills = results[1].status === 'fulfilled' ? results[1].value : [];
        const products = results[2].status === 'fulfilled' ? results[2].value : [];
        const transactions = results[3].status === 'fulfilled' ? results[3].value : [];

        // Log errors if any
        results.forEach((res, idx) => {
            const names = ['Invoices', 'PurchaseBills', 'Products', 'Transactions'];
            if (res.status === 'rejected') {
                console.error(`[insights] fetch error (${names[idx]}):`, res.reason);
            } else {
                console.log(`[insights] fetch success (${names[idx]}): ${res.value.length} items`);
            }
        });

        // --- Overview ---
        const totalRevenue = invoices.reduce((s, inv) => s + (inv.grandTotal || 0), 0);
        const totalPurchases = purchaseBills.reduce((s, pb) => s + (pb.grandTotal || 0), 0);
        const grossProfit = totalRevenue - totalPurchases;
        const totalCollected = invoices.reduce((s, inv) => s + (inv.amountPaid || 0), 0);
        const collectionRate = totalRevenue > 0 ? totalCollected / totalRevenue : 0;

        const overdueInvoices = invoices.filter(inv =>
            (inv.balanceDue || 0) > 0 && inv.dueDate && new Date(inv.dueDate) < now
        );
        const overdueAmount = overdueInvoices.reduce((s, inv) => s + (inv.balanceDue || 0), 0);

        const upcomingBills = purchaseBills.filter(pb =>
            (pb.balanceDue || 0) > 0 && pb.dueDate && new Date(pb.dueDate) > now
        );
        const upcomingBillsAmount = upcomingBills.reduce((s, pb) => s + (pb.balanceDue || 0), 0);

        const lowStockItems = products.filter(p => (p.lowStockAlert || 0) > 0 && (p.currentStock || 0) <= p.lowStockAlert && p.currentStock > 0);
        const outOfStockItems = products.filter(p => (p.currentStock || 0) <= 0);

        const gstLiability = invoices.reduce((s, inv) => s + (inv.totalTax || 0), 0);
        const gstInputCredit = purchaseBills.reduce((s, pb) => s + (pb.totalTax || 0), 0);

        const pendingReceivables = invoices.filter(inv => (inv.balanceDue || 0) > 0).reduce((s, inv) => s + (inv.balanceDue || 0), 0);
        const pendingPayables = purchaseBills.filter(pb => (pb.balanceDue || 0) > 0).reduce((s, pb) => s + (pb.balanceDue || 0), 0);

        // --- Monthly data (last 12 months) ---
        const monthlyMap = {};
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const label = d.toLocaleString('default', { month: 'short', year: '2-digit' });
            monthlyMap[key] = { month: label, revenue: 0, purchases: 0, profit: 0, collected: 0, paid: 0 };
        }
        invoices.forEach(inv => {
            if (!inv.date) return;
            const key = inv.date.toISOString().slice(0, 7);
            if (monthlyMap[key]) {
                monthlyMap[key].revenue += (inv.grandTotal || 0);
                monthlyMap[key].collected += (inv.amountPaid || 0);
            }
        });
        purchaseBills.forEach(pb => {
            if (!pb.date) return;
            const key = pb.date.toISOString().slice(0, 7);
            if (monthlyMap[key]) {
                monthlyMap[key].purchases += (pb.grandTotal || 0);
                monthlyMap[key].paid += (pb.amountPaid || 0);
            }
        });
        const monthlyData = Object.values(monthlyMap).map(m => ({
            ...m,
            profit: m.revenue - m.purchases
        }));

        // --- Top Clients ---
        const clientMap = {};
        invoices.forEach(inv => {
            const id = inv.clientId;
            if (!id) return;
            const name = inv.client?.companyName || inv.client?.person?.name || 'Unknown';
            if (!clientMap[id]) clientMap[id] = { id, name, totalInvoiced: 0, totalCollected: 0, invoiceCount: 0, paymentDays: [] };
            clientMap[id].totalInvoiced += (inv.grandTotal || 0);
            clientMap[id].totalCollected += (inv.amountPaid || 0);
            clientMap[id].invoiceCount++;
            if (inv.payments && inv.payments.length > 0) {
                const invDate = new Date(inv.date);
                inv.payments.forEach(p => {
                    if (!p.date) return;
                    const days = Math.round((new Date(p.date) - invDate) / 86400000);
                    if (days >= 0) clientMap[id].paymentDays.push(days);
                });
            }
        });
        const topClients = Object.values(clientMap)
            .map(c => ({
                id: c.id, name: c.name, totalInvoiced: c.totalInvoiced,
                totalCollected: c.totalCollected, invoiceCount: c.invoiceCount,
                collectionRate: c.totalInvoiced > 0 ? c.totalCollected / c.totalInvoiced : 0,
                avgPaymentDays: c.paymentDays.length > 0 ? Math.round(c.paymentDays.reduce((a, b) => a + b, 0) / c.paymentDays.length) : null
            }))
            .sort((a, b) => b.totalInvoiced - a.totalInvoiced)
            .slice(0, 10);

        // --- Top Vendors ---
        const vendorMap = {};
        purchaseBills.forEach(pb => {
            const id = pb.clientId;
            if (!id) return;
            const name = pb.client?.companyName || pb.client?.person?.name || 'Unknown';
            if (!vendorMap[id]) vendorMap[id] = { id, name, totalPurchased: 0, totalPaid: 0, billCount: 0 };
            vendorMap[id].totalPurchased += (pb.grandTotal || 0);
            vendorMap[id].totalPaid += (pb.amountPaid || 0);
            vendorMap[id].billCount++;
        });
        const topVendors = Object.values(vendorMap)
            .sort((a, b) => b.totalPurchased - a.totalPurchased)
            .slice(0, 10);

        // --- Top Products ---
        const productMap = {};
        invoices.forEach(inv => {
            (inv.items || []).forEach(item => {
                const pid = item.productId || `desc_${item.description}`;
                const name = item.product?.name || item.description || 'Unknown';
                if (!productMap[pid]) productMap[pid] = {
                    id: pid, name, qtySold: 0, revenue: 0,
                    currentStock: item.product?.currentStock ?? null
                };
                productMap[pid].qtySold += (item.quantity || 0);
                productMap[pid].revenue += (item.totalAmount || 0);
            });
        });
        const topProducts = Object.values(productMap)
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 10);

        // --- Business Health Score ---
        const cashIn = transactions.filter(t => t.txType?.direction === 'IN').reduce((s, t) => s + Math.abs(t.amount), 0);
        const cashOut = transactions.filter(t => t.txType?.direction === 'OUT').reduce((s, t) => s + Math.abs(t.amount), 0);
        const netCash = cashIn - cashOut;
        const cashScore = Math.min(20, Math.max(0, netCash >= 0 ? 20 : netCash > -100000 ? 10 : 0));

        const receivablesScore = Math.round(Math.min(1, collectionRate) * 20);

        const totalBillsCount = purchaseBills.length;
        const paidBills = purchaseBills.filter(pb => pb.status === 'PAID').length;
        const payablesScore = totalBillsCount > 0 ? Math.round((paidBills / totalBillsCount) * 15) : 15;

        const recentMonths = monthlyData.slice(-3);
        const olderMonths = monthlyData.slice(-6, -3);
        const recentRevAvg = (recentMonths.reduce((s, m) => s + m.revenue, 0) / 3) || 0;
        const olderRevAvg = (olderMonths.reduce((s, m) => s + m.revenue, 0) / 3) || 0;
        const growthRate = olderRevAvg > 0 ? (recentRevAvg - olderRevAvg) / olderRevAvg : 0;
        const growthScore = Math.min(20, Math.max(0, 10 + Math.round(growthRate * 10)));

        const totalUniqueProducts = products.length;
        const healthyProductsCount = products.filter(p => (p.currentStock || 0) > (p.lowStockAlert || 0)).length;
        const inventoryScore = totalUniqueProducts > 0 ? Math.round((healthyProductsCount / totalUniqueProducts) * 10) : 10;

        const top3Revenue = topClients.slice(0, 3).reduce((s, c) => s + c.totalInvoiced, 0);
        const concentrationRatio = totalRevenue > 0 ? top3Revenue / totalRevenue : 0;
        const diversificationScore = Math.max(0, Math.round((1 - concentrationRatio) * 15));

        const healthScore = Math.min(100, cashScore + receivablesScore + payablesScore + growthScore + inventoryScore + diversificationScore);
        const healthLabel = healthScore >= 80 ? 'THRIVING' : healthScore >= 65 ? 'STRONG' : healthScore >= 45 ? 'STABLE' : healthScore >= 25 ? 'STRESSED' : 'CRITICAL';

        // --- Milestones ---
        const milestones = [];
        if (invoices.length >= 100) milestones.push({ id: 'century_club', icon: '💯', name: 'Century Club', desc: `${invoices.length} invoices created.` });
        if (Object.keys(vendorMap).length >= 50) milestones.push({ id: 'vendor_network', icon: '🌐', name: 'Vendor Network', desc: `${Object.keys(vendorMap).length} vendor relationships.` });
        const totalStockQty = products.reduce((s, p) => s + (p.currentStock || 0), 0);
        if (totalStockQty >= 1000) milestones.push({ id: 'product_empire', icon: '🏭', name: 'Product Empire', desc: `${Math.round(totalStockQty)} units in inventory.` });
        if (collectionRate >= 0.9 && invoices.length > 0) milestones.push({ id: 'collection_master', icon: '🎯', name: 'Collection Master', desc: `${(collectionRate * 100).toFixed(1)}% collection rate.` });
        const gstInvoicesCount = invoices.filter(inv => (inv.totalTax || 0) > 0).length;
        if (gstInvoicesCount >= 10) milestones.push({ id: 'gst_compliant', icon: '📋', name: 'GST Compliant', desc: `${gstInvoicesCount} GST invoices processed.` });
        if (totalBillsCount > 0 && paidBills / totalBillsCount >= 0.8) milestones.push({ id: 'on_time_payer', icon: '⚡', name: 'On-Time Payer', desc: `${Math.round(paidBills / totalBillsCount * 100)}% bills paid.` });
        if (totalRevenue >= 10000000) milestones.push({ id: 'rev_1cr', icon: '👑', name: '1 Crore Club', desc: 'Revenue crossed ₹1 Crore!' });
        else if (totalRevenue >= 5000000) milestones.push({ id: 'rev_50l', icon: '🚀', name: 'Revenue Rocket', desc: 'Revenue crossed ₹50 Lakhs!' });
        else if (totalRevenue >= 1000000) milestones.push({ id: 'rev_10l', icon: '⭐', name: 'Revenue Star', desc: 'Revenue crossed ₹10 Lakhs!' });

        // --- Architect Insights ---
        const architectInsights = [];
        if (totalRevenue > 0) {
            const margin = (grossProfit / totalRevenue) * 100;
            architectInsights.push({
                id: 'gross_margin', priority: margin > 30 ? 'low' : margin > 15 ? 'medium' : 'high',
                title: `Gross Margin: ${margin.toFixed(1)}%`,
                message: margin > 30 ? 'Excellent margins. Your pricing strategy is working well.' : margin > 15 ? 'Moderate margins. Consider reducing procurement costs.' : 'Thin margins. Review pricing or negotiate with suppliers.'
            });
        }
        if (concentrationRatio > 0.6 && topClients.length > 0) {
            architectInsights.push({
                id: 'concentration_risk', priority: 'high',
                title: 'Client Concentration Risk',
                message: `Top 3 clients = ${(concentrationRatio * 100).toFixed(0)}% of revenue. Diversify to reduce dependency.`
            });
        }
        if (gstLiability > 0) {
            const netGST = gstLiability - gstInputCredit;
            architectInsights.push({
                id: 'gst_summary', priority: netGST > 50000 ? 'medium' : 'low',
                title: `GST Net Liability: ₹${Math.round(netGST).toLocaleString('en-IN')}`,
                message: `Output tax: ₹${Math.round(gstLiability).toLocaleString('en-IN')} | Input credit: ₹${Math.round(gstInputCredit).toLocaleString('en-IN')}`
            });
        }
        if (overdueAmount > 0) {
            architectInsights.push({
                id: 'overdue', priority: overdueAmount > 100000 ? 'high' : 'medium',
                title: `₹${Math.round(overdueAmount).toLocaleString('en-IN')} Overdue`,
                message: `${overdueInvoices.length} invoice${overdueInvoices.length !== 1 ? 's' : ''} overdue. Follow up to improve cash flow.`
            });
        }
        if (lowStockItems.length > 0) {
            architectInsights.push({
                id: 'low_stock', priority: 'medium',
                title: `${lowStockItems.length} Products Low on Stock`,
                message: `${lowStockItems.slice(0, 3).map(p => p.name).join(', ')}${lowStockItems.length > 3 ? '...' : ''} — reorder soon.`
            });
        }

        // --- Strategic Peak ---
        const strategicPeak = monthlyData.reduce((best, m) => (!best || m.profit > best.profit ? m : best), null);
        const avgMonthlyRevenue = totalRevenue / 12;
        const avgMonthlyPurchases = totalPurchases / 12;

        res.json({
            overview: {
                totalRevenue, totalPurchases, grossProfit,
                totalCollected, collectionRate,
                overdueAmount, overdueInvoicesCount: overdueInvoices.length,
                upcomingBillsAmount, pendingReceivables, pendingPayables,
                gstLiability, gstInputCredit,
                lowStockCount: lowStockItems.length, outOfStockCount: outOfStockItems.length,
                invoiceCount: invoices.length, billCount: purchaseBills.length
            },
            monthlyData,
            topClients,
            topVendors,
            topProducts,
            businessHealth: {
                score: healthScore, label: healthLabel,
                breakdown: { cashScore, receivablesScore, payablesScore, growthScore, inventoryScore, diversificationScore }
            },
            predictions: { projectedRevenue: avgMonthlyRevenue, projectedExpenses: avgMonthlyPurchases, pendingReceivables, pendingPayables },
            milestones,
            architectInsights,
            strategic: {
                avgMonthlyRevenue, avgMonthlyPurchases,
                avgMonthlyProfit: avgMonthlyRevenue - avgMonthlyPurchases,
                strategicPeak
            }
        });
    } catch (error) {
        console.error('Insights full error:', error);
        res.status(500).json({ error: 'Failed to compute insights: ' + error.message });
    }

});

module.exports = router;
