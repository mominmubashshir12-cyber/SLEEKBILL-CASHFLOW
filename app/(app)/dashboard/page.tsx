"use client";

import { useEffect, useState } from 'react';
import { type Transaction, type SummaryData } from '@/app/lib/api';
import DashboardCharts from '@/components/DashboardCharts';
import MoneyFlowChart from '@/components/MoneyFlowChart';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RechartsTooltip, Cell, PieChart, Pie } from 'recharts';
import { Wallet, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownLeft, Clock, Banknote, Package, Users, FileText, AlertTriangle, Minus } from 'lucide-react';
import { API_BASE_URL } from '@/app/lib/api';
import { useFirm } from '@/contexts/FirmContext';

// Safe fetch wrapper
const fetchSafe = async (url: string) => {
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        return await res.json();
    } catch (error) {
        console.error(`Fetch failed for ${url}:`, error);
        return null;
    }
};

export default function DashboardPage() {
    const { currentFirm, isFirmsLoading } = useFirm();
    const [summary, setSummary] = useState<SummaryData | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);

    // Derived metrics state
    const [metrics, setMetrics] = useState({
        invoicedMTD: null as number | null,
        invoicedLastMonth: null as number | null,
        receivables: null as number | null,
        overdueCount: null as number | null,
        collectionsMTD: null as number | null,
        purchasedMTD: null as number | null,
        purchasedCount: null as number | null,
        payables: null as number | null,
        payablesOverdueCount: null as number | null,
        activeProductsCount: null as number | null,
        lowStockCount: null as number | null,
        outOfStockCount: null as number | null,
        revenueByClient: null as any[] | null,
        customersCount: null as number | null,
        vendorsCount: null as number | null,
    });

    const [loading, setLoading] = useState(true);

    async function loadData() {
        try {
            setLoading(true);
            const today = new Date();
            const todayStr = today.toISOString().split('T')[0];
            const firstDayStr = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];

            // Last month boundaries
            const firstDayLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
            const lastDayLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
            const firstDayLMStr = firstDayLastMonth.toISOString().split('T')[0];
            const lastDayLMStr = lastDayLastMonth.toISOString().split('T')[0];

            const fid = currentFirm?.id ? `&firmId=${currentFirm.id}` : '';

            // 1. Fetch Core Dashboard Elements Safely
            const [sumData, txData] = await Promise.all([
                fetchSafe(`${API_BASE_URL}/summary?${fid.slice(1)}`),
                fetchSafe(`${API_BASE_URL}/transactions?startDate=${todayStr}&endDate=${todayStr}${fid}`)
            ]);

            setSummary(sumData);
            setTransactions(txData || []);

            // 2. Focused Parallel Execution via try-catch wrapped isolated blocks
            const [
                invoicesMTD,
                invoicesLastMonth,
                outstandingInvoices,
                collectionsMTD,
                purchasesMTD,
                outstandingBills,
                allProducts,
                clientsData,
                allInvoices // For Revenue Leaders mapping
            ] = await Promise.all([
                fetchSafe(`${API_BASE_URL}/invoices?startDate=${firstDayStr}${fid}`),
                fetchSafe(`${API_BASE_URL}/invoices?startDate=${firstDayLMStr}&endDate=${lastDayLMStr}${fid}`),
                fetchSafe(`${API_BASE_URL}/invoices?status=UNPAID,PARTIALLY_PAID${fid}`),
                fetchSafe(`${API_BASE_URL}/payments?type=RECEIVED&startDate=${firstDayStr}${fid}`),
                fetchSafe(`${API_BASE_URL}/purchase-bills?startDate=${firstDayStr}${fid}`),
                fetchSafe(`${API_BASE_URL}/purchase-bills?status=UNPAID,PARTIALLY_PAID${fid}`),
                fetchSafe(`${API_BASE_URL}/products?isActive=true`), // Products are shared
                fetchSafe(`${API_BASE_URL}/clients`), // Clients are shared
                fetchSafe(`${API_BASE_URL}/invoices?${fid.slice(1)}`)
            ]);

            const safeReduce = (arr: any[], key: string) => arr ? arr.reduce((sum, item) => sum + (item[key] || 0), 0) : null;

            // TRADE OPERATIONS
            const invMTD = safeReduce(invoicesMTD, 'grandTotal');
            const invLM = safeReduce(invoicesLastMonth, 'grandTotal');
            const rec = safeReduce(outstandingInvoices, 'balanceDue');
            const overCount = outstandingInvoices ? outstandingInvoices.filter((inv: any) => new Date(inv.dueDate || inv.date) < today && inv.balanceDue > 0).length : null;
            const collMTD = safeReduce(collectionsMTD, 'amount');

            // SUPPLY CHAIN
            const purMTD = safeReduce(purchasesMTD, 'grandTotal');
            const purCount = purchasesMTD ? purchasesMTD.length : null;
            const pay = safeReduce(outstandingBills, 'balanceDue');
            const payOverCount = outstandingBills ? outstandingBills.filter((pb: any) => new Date(pb.dueDate || pb.date) < today && pb.balanceDue > 0).length : null;

            const activeProds = allProducts ? allProducts.length : null;
            const lowStock = allProducts ? allProducts.filter((p: any) => p.currentStock <= p.lowStockAlert && p.currentStock > 0).length : null;
            const outOfStock = allProducts ? allProducts.filter((p: any) => p.currentStock <= 0).length : null;

            // CLIENT INTELLIGENCE
            let revByClient = null;
            let custCount = null;
            let vendCount = null;

            if (clientsData && Array.isArray(clientsData)) {
                custCount = clientsData.filter(c => c.type === 'CUSTOMER' || c.type === 'BOTH').length;
                vendCount = clientsData.filter(c => c.type === 'VENDOR' || c.type === 'BOTH').length;

                if (allInvoices) {
                    const revenueMap: Record<number, number> = {};
                    allInvoices.forEach((inv: any) => {
                        revenueMap[inv.clientId] = (revenueMap[inv.clientId] || 0) + inv.grandTotal;
                    });
                    revByClient = clientsData.map(c => ({
                        name: c.companyName || (c.person?.name) || 'Unknown',
                        revenue: revenueMap[c.id] || 0
                    })).filter(c => c.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
                }
            }

            setMetrics({
                invoicedMTD: invMTD,
                invoicedLastMonth: invLM,
                receivables: rec,
                overdueCount: overCount,
                collectionsMTD: collMTD,
                purchasedMTD: purMTD,
                purchasedCount: purCount,
                payables: pay,
                payablesOverdueCount: payOverCount,
                activeProductsCount: activeProds,
                lowStockCount: lowStock,
                outOfStockCount: outOfStock,
                revenueByClient: revByClient,
                customersCount: custCount,
                vendorsCount: vendCount
            });

        } catch (e) {
            console.error("Dashboard load failed", e);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (currentFirm) loadData();
    }, [currentFirm]);

    const netChange = (summary?.todayIn || 0) - (summary?.todayOut || 0);

    if (isFirmsLoading || (loading && currentFirm && !summary)) {
        return (
            <div className="h-full flex items-center justify-center p-8">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-brand-primary/20 border-t-brand-primary rounded-full animate-spin" />
                    <span className="text-text-secondary font-bold tracking-widest text-[10px] uppercase">Booting Command Center...</span>
                </div>
            </div>
        );
    }

    if (!currentFirm && !isFirmsLoading) {
        return (
            <div className="h-full flex items-center justify-center p-8">
                <div className="flex flex-col items-center gap-4 text-center">
                    <div className="w-16 h-16 bg-surface-highlight rounded-full flex items-center justify-center mb-2 border border-border-base">
                        <span className="text-3xl">🏢</span>
                    </div>
                    <h2 className="text-2xl font-black text-text-primary tracking-tight">No Firm Selected</h2>
                    <p className="text-text-secondary text-sm font-medium max-w-sm mb-2">
                        Please select an existing firm or create a new one from the sidebar to view your command center.
                    </p>
                    <button
                        onClick={() => window.dispatchEvent(new CustomEvent('open-add-firm-modal'))}
                        className="mt-2 px-6 py-3 bg-brand-primary text-white rounded-xl font-bold hover:bg-brand-primary/90 transition-colors text-sm"
                    >
                        Create New Firm
                    </button>
                </div>
            </div>
        );
    }

    const valStr = (val: number | null, prefix = '₹') => val === null ? '—' : `${prefix}${val.toLocaleString()}`;

    // Calculate Invoiced % Change
    let invoicedPercentChange = null;
    let invoicedChangePolarity = 'neutral';
    if (metrics.invoicedMTD !== null && metrics.invoicedLastMonth !== null) {
        if (metrics.invoicedLastMonth === 0) {
            invoicedPercentChange = metrics.invoicedMTD > 0 ? 100 : 0;
            invoicedChangePolarity = metrics.invoicedMTD > 0 ? 'positive' : 'neutral';
        } else {
            invoicedPercentChange = ((metrics.invoicedMTD - metrics.invoicedLastMonth) / metrics.invoicedLastMonth) * 100;
            invoicedChangePolarity = invoicedPercentChange > 0 ? 'positive' : invoicedPercentChange < 0 ? 'negative' : 'neutral';
        }
    }

    return (
        <div className="p-8 space-y-10 max-w-7xl mx-auto pb-20 scrollbar-hide">
            {/* Header Area */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-4xl font-black text-text-primary tracking-tighter">COMMAND CENTER</h1>
                    <p className="text-text-secondary font-medium mt-1 uppercase text-[10px] tracking-[0.2em]">Operational Overview • Real-time</p>
                </div>
                <div className="glass px-6 py-4 rounded-3xl flex items-center gap-4">
                    <div className="p-2 bg-brand-primary/20 rounded-xl">
                        <Clock className="w-4 h-4 text-brand-primary" />
                    </div>
                    <div>
                        <div className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">System Date</div>
                        <div className="text-text-primary font-bold text-sm">
                            {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Core Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {/* Main Liquidity Card */}
                <div className="card-premium p-8 rounded-[40px] relative overflow-hidden group">
                    <div className="absolute -top-10 -right-10 w-40 h-40 bg-brand-primary/10 rounded-full blur-3xl group-hover:bg-brand-primary/20 transition-all duration-700" />
                    <div className="flex items-center gap-3 mb-8">
                        <div className="p-2.5 bg-brand-primary/10 rounded-2xl">
                            <Wallet className="w-5 h-5 text-brand-primary" />
                        </div>
                        <span className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em]">Total Liquidity</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-text-secondary text-2xl font-light">₹</span>
                        <span className="text-6xl font-black text-text-primary tracking-tighter">
                            {summary ? summary.currentBalance.toLocaleString() : '—'}
                        </span>
                    </div>
                    <p className="mt-4 text-xs font-medium text-text-secondary">
                        Aggregate vault balance across all tracked channels.
                    </p>
                </div>

                {/* Flow Matrix */}
                <div className="space-y-6">
                    <div className="glass p-5 rounded-[32px] flex justify-between items-center hover:bg-white/[0.08] transition-all cursor-default group">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-brand-emerald/10 rounded-2xl group-hover:scale-110 transition-transform">
                                <ArrowUpRight className="w-5 h-5 text-brand-emerald" />
                            </div>
                            <div>
                                <h3 className="text-text-tertiary text-[10px] font-black uppercase tracking-widest">Daily Inflow</h3>
                                <p className="text-2xl font-black text-brand-emerald tabular-nums">{summary ? `+₹${summary.todayIn.toLocaleString()}` : '—'}</p>
                            </div>
                        </div>
                    </div>
                    <div className="glass p-5 rounded-[32px] flex justify-between items-center hover:bg-white/[0.08] transition-all cursor-default group">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-brand-rose/10 rounded-2xl group-hover:scale-110 transition-transform">
                                <ArrowDownLeft className="w-5 h-5 text-brand-rose" />
                            </div>
                            <div>
                                <h3 className="text-text-tertiary text-[10px] font-black uppercase tracking-widest">Daily Outflow</h3>
                                <p className="text-2xl font-black text-brand-rose tabular-nums">{summary ? `-₹${summary.todayOut.toLocaleString()}` : '—'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Pulse Indicator */}
                <div className="card-premium p-8 rounded-[40px] flex flex-col justify-center relative overflow-hidden">
                    <div className={`absolute inset-0 opacity-10 blur-2xl ${summary ? (netChange >= 0 ? 'bg-brand-emerald' : 'bg-brand-rose') : 'bg-gray-500'}`} />
                    <h3 className="relative z-10 text-text-tertiary text-[10px] font-black uppercase tracking-widest mb-4">Pulse Status</h3>
                    <div className="relative z-10 flex items-center gap-3">
                        <div className={`text-4xl font-black tracking-tighter ${!summary ? 'text-text-secondary' : netChange >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                            {summary ? `${netChange >= 0 ? '+' : ''}₹${netChange.toLocaleString()}` : '—'}
                        </div>
                        <div className={`px-2 py-1 rounded-lg text-[10px] font-black ${!summary ? 'bg-gray-500/10 text-text-tertiary' : netChange >= 0 ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-rose/10 text-brand-rose'}`}>
                            {summary ? (netChange >= 0 ? 'NET GAIN' : 'DEFICIT') : 'UNKNOWN'}
                        </div>
                    </div>
                    <p className="relative z-10 mt-3 text-xs font-semibold text-text-tertiary uppercase tracking-widest">24H Delta Result</p>
                </div>
            </div>

            {/* Analytic Visuals */}
            <DashboardCharts />

            {/* Money Flow Visualizer */}
            <MoneyFlowChart transactions={transactions} />

            {/* TRADE OPERATIONS */}
            <div className="space-y-6">
                <div>
                    <h2 className="text-xl font-bold text-text-primary tracking-tight">TRADE OPERATIONS</h2>
                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] mt-1">Invoice & Sales Data</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* INVOICED (MTD) */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xs font-semibold tracking-wider text-text-tertiary uppercase tracking-widest">INVOICED (MTD)</h3>
                            <FileText className="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                            <div className="text-3xl font-bold text-text-primary mb-2">{valStr(metrics.invoicedMTD)}</div>
                            <div className="flex items-center gap-1.5 mt-auto">
                                {invoicedPercentChange !== null ? (
                                    <>
                                        {invoicedChangePolarity === 'positive' && <TrendingUp className="text-[#10B981] w-4 h-4" />}
                                        {invoicedChangePolarity === 'negative' && <TrendingDown className="text-[#EF4444] w-4 h-4" />}
                                        {invoicedChangePolarity === 'neutral' && <Minus className="text-text-secondary w-4 h-4" />}
                                        <span className={`text-xs font-medium ${invoicedChangePolarity === 'positive' ? 'text-[#10B981]' : invoicedChangePolarity === 'negative' ? 'text-[#EF4444]' : 'text-text-secondary'}`}>
                                            {Math.abs(invoicedPercentChange).toFixed(1)}% vs last month
                                        </span>
                                    </>
                                ) : (
                                    <span className="text-xs font-medium text-text-tertiary">— vs last month</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* RECEIVABLES */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xs font-semibold tracking-wider text-text-tertiary uppercase tracking-widest">RECEIVABLES</h3>
                            <Banknote className="w-5 h-5 text-emerald-500" />
                        </div>
                        <div>
                            <div className="text-3xl font-bold text-text-primary mb-2">{valStr(metrics.receivables)}</div>
                            <div className="mt-auto">
                                {metrics.overdueCount !== null ? (
                                    metrics.overdueCount > 0 ? (
                                        <span className="text-xs font-bold text-[#EF4444] bg-[#EF4444]/10 px-2 py-1 rounded">
                                            {metrics.overdueCount} OVERDUE
                                        </span>
                                    ) : (
                                        <span className="text-xs font-medium text-text-secondary">All current</span>
                                    )
                                ) : (
                                    <span className="text-xs font-medium text-text-tertiary">—</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* COLLECTIONS (MTD) */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xs font-semibold tracking-wider text-text-tertiary uppercase tracking-widest">COLLECTIONS (MTD)</h3>
                            <Wallet className="w-5 h-5 text-emerald-400" />
                        </div>
                        <div>
                            <div className="text-3xl font-bold text-text-primary mb-3">{valStr(metrics.collectionsMTD)}</div>
                            <div className="mt-auto">
                                <div className="w-full bg-surface-highlight h-1.5 rounded-full overflow-hidden border border-border-base">
                                    <div
                                        className="bg-[#10B981] h-full rounded-full transition-all"
                                        style={{ width: `${(metrics.invoicedMTD && metrics.collectionsMTD) ? Math.min((metrics.collectionsMTD / metrics.invoicedMTD) * 100, 100) : 0}%` }}
                                    />
                                </div>
                                <p className="text-[10px] font-semibold text-text-secondary mt-2 text-right">
                                    {(metrics.invoicedMTD && metrics.collectionsMTD) ? Math.round((metrics.collectionsMTD / metrics.invoicedMTD) * 100) : '—'}% OF INVOICED
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* SUPPLY CHAIN */}
            <div className="space-y-6">
                <div>
                    <h2 className="text-xl font-bold text-text-primary tracking-tight">SUPPLY CHAIN</h2>
                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] mt-1">Purchases & Inventory</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* PURCHASES (MTD) */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xs font-semibold tracking-wider text-text-tertiary uppercase tracking-widest">PURCHASES (MTD)</h3>
                            <Package className="w-5 h-5 text-indigo-400" />
                        </div>
                        <div>
                            <div className="text-3xl font-bold text-text-primary mb-2">{valStr(metrics.purchasedMTD)}</div>
                            <div className="mt-auto">
                                <span className="text-xs font-medium text-text-secondary">{metrics.purchasedCount !== null ? `${metrics.purchasedCount} Bills` : '— Bills'}</span>
                            </div>
                        </div>
                    </div>

                    {/* PAYABLES */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xs font-semibold tracking-wider text-text-tertiary uppercase tracking-widest">PAYABLES</h3>
                            <ArrowUpRight className="w-5 h-5 text-[#F59E0B]" />
                        </div>
                        <div>
                            <div className="text-3xl font-bold text-text-primary mb-2">{valStr(metrics.payables)}</div>
                            <div className="mt-auto">
                                {metrics.payablesOverdueCount !== null ? (
                                    metrics.payablesOverdueCount > 0 ? (
                                        <span className="text-xs font-bold text-[#EF4444] bg-[#EF4444]/10 px-2 py-1 rounded">
                                            {metrics.payablesOverdueCount} OVERDUE
                                        </span>
                                    ) : (
                                        <span className="text-xs font-medium text-text-secondary">All current</span>
                                    )
                                ) : (
                                    <span className="text-xs font-medium text-text-tertiary">—</span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* INVENTORY ALERTS */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 flex flex-col justify-between hover:border-brand-primary/30 transition-colors shadow-sm">
                        <div className="flex justify-between items-start mb-4">
                            <h3 className="text-xs font-semibold tracking-wider text-text-tertiary uppercase tracking-widest">INVENTORY ALERTS</h3>
                            <AlertTriangle className="w-5 h-5 text-[#F59E0B]" />
                        </div>
                        <div>
                            <div className="flex items-center gap-4 mb-2">
                                <div className="flex items-center gap-2">
                                    {metrics.lowStockCount !== null && metrics.lowStockCount > 0 && (
                                        <span className="relative flex h-3 w-3">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#EF4444] opacity-75"></span>
                                            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#EF4444]"></span>
                                        </span>
                                    )}
                                    <div className="text-3xl font-bold text-white">{metrics.lowStockCount !== null ? metrics.lowStockCount : '—'}</div>
                                    <span className="text-xs font-medium text-text-secondary">Low Stock</span>
                                </div>

                                <div className="h-8 w-px bg-gray-700"></div>

                                <div className="flex items-center gap-2">
                                    <div className="text-2xl font-bold text-[#EF4444]">{metrics.outOfStockCount !== null ? metrics.outOfStockCount : '—'}</div>
                                    <span className="text-xs font-medium text-text-secondary">Out</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* REVENUE LEADERS */}
            <div className="space-y-6">
                <div>
                    <h2 className="text-xl font-bold text-text-primary tracking-tight">REVENUE LEADERS</h2>
                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] mt-1">Top 5 Clients By Lifetime Value</p>
                </div>
                <div className="bg-surface rounded-2xl border border-border-base p-6 w-full h-72 shadow-sm">
                    {metrics.revenueByClient === null ? (
                        <div className="w-full h-full flex flex-col items-center justify-center">
                            <span className="text-text-tertiary font-bold tracking-widest text-[10px] uppercase">— Loading Data —</span>
                        </div>
                    ) : metrics.revenueByClient.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={metrics.revenueByClient} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                                <XAxis type="number" hide />
                                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#9CA3AF', fontSize: 13, fontWeight: 500 }} width={220} />
                                <RechartsTooltip
                                    cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                                    contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', borderRadius: '8px' }}
                                    formatter={(value: any) => [`₹${Number(value).toLocaleString()}`, 'Revenue']}
                                />
                                <Bar dataKey="revenue" fill="#3B82F6" radius={[0, 4, 4, 0]} barSize={28}>
                                    {metrics.revenueByClient.map((entry: any, index: number) => (
                                        <Cell key={`cell-${index}`} fill={index === 0 ? '#10B981' : '#3B82F6'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                            <span className="text-text-tertiary font-bold tracking-widest text-[10px] uppercase">No Revenue Data</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Live Feed */}
            <div className="card-premium rounded-[40px] overflow-hidden">
                <div className="p-8 pb-4 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-text-primary tracking-tight">Today's Ledger History</h2>
                        <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mt-1">Live Transaction Stream</p>
                    </div>
                    <div className="px-4 py-1.5 bg-surface-highlight border border-white/5 rounded-full text-[10px] font-black text-text-secondary tracking-widest uppercase">
                        {transactions ? transactions.length : 0} Nodes Recorded
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="text-text-tertiary text-[10px] font-black uppercase tracking-[0.2em]">
                            <tr>
                                <th className="px-8 py-5">Source / Target</th>
                                <th className="px-8 py-5">Classification</th>
                                <th className="px-8 py-5">Status</th>
                                <th className="px-8 py-5 text-right font-black">Net Change</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.03]">
                            {transactions && transactions.map((tx) => (
                                <tr key={tx.id} className="hover:bg-white/[0.02] transition-colors duration-150 group">
                                    <td className="px-8 py-5">
                                        <div className="text-text-primary font-bold">{tx.person?.name || 'System Entry'}</div>
                                        <div className="text-[10px] text-text-tertiary uppercase font-black tracking-widest mt-0.5 flex items-center gap-2">
                                            <div className="w-1 h-1 rounded-full bg-brand-primary" />
                                            Record ID: #{tx.id}
                                        </div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className="text-text-secondary font-semibold text-sm">{tx.category?.name || 'Unclassified'}</div>
                                        <div className="text-[10px] text-text-tertiary uppercase font-bold tracking-widest">{tx.txType.name}</div>
                                    </td>
                                    <td className="px-8 py-5">
                                        <div className={`inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase border
                                            ${tx.txType.direction === 'IN'
                                                ? 'bg-brand-emerald/10 text-brand-emerald border-brand-emerald/20'
                                                : 'bg-brand-rose/10 text-brand-rose border-brand-rose/20'}`}>
                                            {tx.txType.direction === 'IN' ? 'Inflow' : 'Outflow'}
                                        </div>
                                    </td>
                                    <td className={`px-8 py-5 text-right font-black text-lg tabular-nums ${tx.signedAmount >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                                        {tx.signedAmount >= 0 ? '+' : ''}{Math.abs(tx.amount).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                            {(!transactions || transactions.length === 0) && (
                                <tr>
                                    <td colSpan={4} className="px-8 py-20 text-center">
                                        <div className="text-5xl mb-4 opacity-20">📭</div>
                                        <div className="text-text-tertiary text-xs font-black uppercase tracking-[0.3em]">{!transactions ? 'Data Fetch Error' : 'No activity detected on this cycle'}</div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
