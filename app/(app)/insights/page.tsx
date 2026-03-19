"use client";

import { useEffect, useState } from 'react';
import {
    ResponsiveContainer, PieChart, Pie, Cell,
    AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine,
    ScatterChart, Scatter, ZAxis
} from 'recharts';
import MoneyFlowChart from '@/components/MoneyFlowChart';
import { fetchTransactions, type Transaction } from '@/app/lib/api';
import { useFirm } from '@/contexts/FirmContext';
import {
    Shield, TrendingUp, Trophy, Zap, Target, Award,
    Brain, AlertTriangle, AlertOctagon, CheckCircle, Activity,
    Sparkles, Package, Users, ShoppingCart
} from 'lucide-react';

const API = 'http://localhost:3456/api';
const fmt = (n: number) => Math.round(n).toLocaleString('en-IN');
const fmtK = (n: number) => n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(0)}k` : `₹${Math.round(n)}`;

interface InsightsFull {
    overview: {
        totalRevenue: number; totalPurchases: number; grossProfit: number;
        totalCollected: number; collectionRate: number;
        overdueAmount: number; overdueInvoicesCount: number;
        upcomingBillsAmount: number; pendingReceivables: number; pendingPayables: number;
        gstLiability: number; gstInputCredit: number;
        lowStockCount: number; outOfStockCount: number;
        invoiceCount: number; billCount: number;
    };
    monthlyData: { month: string; revenue: number; purchases: number; profit: number; collected: number; paid: number }[];
    topClients: { id: number; name: string; totalInvoiced: number; totalCollected: number; invoiceCount: number; collectionRate: number; avgPaymentDays: number | null }[];
    topVendors: { id: number; name: string; totalPurchased: number; totalPaid: number; billCount: number }[];
    topProducts: { id: number | string; name: string; qtySold: number; revenue: number; currentStock: number | null }[];
    businessHealth: { score: number; label: string; breakdown: Record<string, number> };
    predictions: { projectedRevenue: number; projectedExpenses: number; pendingReceivables: number; pendingPayables: number };
    milestones: { id: string; icon: string; name: string; desc: string }[];
    architectInsights: { id: string; priority: 'high' | 'medium' | 'low'; title: string; message: string }[];
    strategic: { avgMonthlyRevenue: number; avgMonthlyPurchases: number; avgMonthlyProfit: number; strategicPeak: { month: string; profit: number } | null };
}

const HEALTH_COLORS: Record<string, string> = {
    THRIVING: 'text-emerald-400', STRONG: 'text-teal-400',
    STABLE: 'text-cyan-400', STRESSED: 'text-amber-400', CRITICAL: 'text-rose-400'
};
const HEALTH_BG: Record<string, string> = {
    THRIVING: 'from-emerald-500/20 to-teal-500/20', STRONG: 'from-teal-500/20 to-cyan-500/20',
    STABLE: 'from-cyan-500/20 to-blue-500/20', STRESSED: 'from-amber-500/20 to-orange-500/20', CRITICAL: 'from-rose-500/20 to-red-500/20'
};

export default function InsightsPage() {
    const { currentFirm, isFirmsLoading } = useFirm();
    const [data, setData] = useState<InsightsFull | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!currentFirm) {
            if (!isFirmsLoading) setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        Promise.all([
            fetch(`${API}/insights/full?firmId=${currentFirm.id}`)
                .then(r => r.ok ? r.json() : r.json().then(e => { throw new Error(e.error || `Server Error (${r.status})`) }))
                .catch(err => {
                    console.error('Insights fetch error:', err);
                    setError(err.message || 'Unknown Fetch Error');
                    return null;
                }),
            fetchTransactions({ limit: 1000, firmId: currentFirm.id }).catch(() => [])
        ]).then(([insightsFull, txs]) => {
            setData(insightsFull);
            setTransactions(txs || []);
        }).finally(() => setLoading(false));
    }, [currentFirm, isFirmsLoading]);

    if (loading) return (
        <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-brand-primary/20 border-t-brand-primary rounded-full animate-spin" />
                <span className="text-text-secondary font-medium animate-pulse">Analyzing Financial Patterns...</span>
            </div>
        </div>
    );

    const ov = data?.overview;
    const health = data?.businessHealth;
    const healthScore = health?.score ?? 0;
    const healthLabel = health?.label ?? 'STABLE';
    const monthly = data?.monthlyData ?? [];
    const topClients = data?.topClients ?? [];
    const topVendors = data?.topVendors ?? [];
    const topProducts = data?.topProducts ?? [];
    const milestones = data?.milestones ?? [];
    const architect = data?.architectInsights ?? [];
    const strategic = data?.strategic;
    const predictions = data?.predictions;

    // Predictive flux chart: expected receivables (green) vs payables (red) per month
    const fluxData = monthly.map(m => ({
        ...m,
        expectedIn: m.collected,
        expectedOut: m.paid,
    }));

    // Scatter data for Client Radar
    const scatterData = topClients.map(c => ({
        x: c.totalInvoiced,
        y: Math.round(c.collectionRate * 100),
        z: c.invoiceCount,
        name: c.name,
        fill: c.collectionRate >= 0.9 ? '#10b981' : c.collectionRate >= 0.6 ? '#f59e0b' : '#f43f5e'
    }));

    // Max revenue for product bar normalisation
    const maxProductRevenue = topProducts.length > 0 ? topProducts[0].revenue : 1;

    if (!data && !loading) return (
        <div className="h-full flex flex-col items-center justify-center p-8 text-center">
            <div className="p-6 bg-rose-500/10 border border-rose-500/20 rounded-[32px] max-w-md">
                <AlertOctagon className="w-12 h-12 text-rose-500 mx-auto mb-4" />
                <h2 className="text-xl font-bold text-text-primary mb-2">Analysis Interrupted</h2>
                <p className="text-text-secondary text-sm mb-6">{error || "We encountered an issue while generating your business insights. This could be due to missing data or a temporary server issue."}</p>
                <button
                    onClick={() => window.location.reload()}
                    className="px-6 py-3 bg-brand-primary text-white font-bold rounded-2xl hover:scale-105 transition-all"
                >
                    Retry Analysis
                </button>
            </div>
            <div className="mt-10 w-full max-w-4xl">
                <MoneyFlowChart transactions={transactions} />
            </div>
        </div>
    );

    return (
        <div className="p-8 space-y-10 max-w-7xl mx-auto pb-20 scrollbar-hide">

            {/* ── Header ── */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-4xl font-black text-text-primary tracking-tighter mb-2">INSIGHTS LAB <span className="text-brand-primary">🦄</span></h1>
                    <p className="text-text-secondary font-medium">Advanced algorithmic analysis of your business intelligence.</p>
                </div>
                {ov && (
                    <div className="flex gap-4 text-right">
                        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl">
                            <div className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400 mb-1">Revenue (12M)</div>
                            <div className="text-xl font-black text-emerald-900 dark:text-emerald-300">₹{fmt(ov.totalRevenue)}</div>
                        </div>
                        <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl">
                            <div className="text-[10px] font-black uppercase tracking-widest text-rose-600 dark:text-rose-400 mb-1">Purchases (12M)</div>
                            <div className="text-xl font-black text-rose-900 dark:text-rose-300">₹{fmt(ov.totalPurchases)}</div>
                        </div>
                    </div>
                )}
            </header>

            {/* ── THE ORACLE ── */}
            {ov && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-hidden">
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-violet-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-3 bg-gradient-to-br from-violet-500/20 to-purple-500/20 rounded-2xl">
                                <Activity className="w-6 h-6 text-violet-400" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-text-primary">The Oracle</h2>
                                <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Business Intelligence Alerts</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className={`p-5 rounded-3xl border ${ov.overdueAmount > 0 ? 'border-rose-500/30 bg-rose-500/10' : 'border-white/5 bg-white/5'}`}>
                                <div className="text-[10px] font-black uppercase tracking-widest text-rose-600 dark:text-rose-400 mb-2">Overdue Receivables</div>
                                <div className="text-2xl font-black text-rose-950 dark:text-white">₹{fmt(ov.overdueAmount)}</div>
                                <div className="text-xs text-rose-800 dark:text-text-tertiary mt-1">{ov.overdueInvoicesCount} invoice{ov.overdueInvoicesCount !== 1 ? 's' : ''}</div>
                            </div>
                            <div className={`p-5 rounded-3xl border ${ov.upcomingBillsAmount > 0 ? 'border-amber-500/30 bg-amber-500/10' : 'border-black/5 dark:border-white/5 bg-black/5 dark:bg-white/5'}`}>
                                <div className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400 mb-2">Upcoming Bills</div>
                                <div className="text-2xl font-black text-amber-950 dark:text-white">₹{fmt(ov.upcomingBillsAmount)}</div>
                                <div className="text-xs text-amber-800 dark:text-text-tertiary mt-1">{ov.billCount} bills total</div>
                            </div>
                            <div className={`p-5 rounded-3xl border ${ov.lowStockCount > 0 ? 'border-orange-500/30 bg-orange-500/10' : 'border-black/5 dark:border-white/5 bg-black/5 dark:bg-white/5'}`}>
                                <div className="text-[10px] font-black uppercase tracking-widest text-orange-600 dark:text-orange-400 mb-2">Low / Out of Stock</div>
                                <div className="text-2xl font-black text-orange-950 dark:text-white">{ov.lowStockCount + ov.outOfStockCount}</div>
                                <div className="text-xs text-orange-800 dark:text-text-tertiary mt-1">{ov.outOfStockCount} out of stock</div>
                            </div>
                            <div className={`p-5 rounded-3xl border ${ov.gstLiability - ov.gstInputCredit > 50000 ? 'border-purple-500/30 bg-purple-500/10' : 'border-black/5 dark:border-white/5 bg-black/5 dark:bg-white/5'}`}>
                                <div className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400 mb-2">Net GST Liability</div>
                                <div className="text-2xl font-black text-purple-950 dark:text-white">₹{fmt(ov.gstLiability - ov.gstInputCredit)}</div>
                                <div className="text-xs text-purple-800 dark:text-text-tertiary mt-1">Credit: ₹{fmt(ov.gstInputCredit)}</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── PREDICTIVE FLUX ── */}
            {monthly.length > 0 && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-hidden">
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-2xl">
                                    <Sparkles className="w-6 h-6 text-cyan-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-text-primary">Predictive Flux</h2>
                                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Revenue vs Purchases • 12-Month View</p>
                                </div>
                            </div>
                            {predictions && (
                                <div className="text-right hidden md:block">
                                    <div className="text-xs text-text-tertiary uppercase tracking-widest">Avg Monthly</div>
                                    <div className="text-xl font-black text-cyan-400">₹{fmt(predictions.projectedRevenue)}</div>
                                </div>
                            )}
                        </div>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={fluxData}>
                                    <defs>
                                        <linearGradient id="greenGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                                            <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="redGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.4} />
                                            <stop offset="100%" stopColor="#f43f5e" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="month" tick={{ fill: '#6b7280', fontSize: 10 }} tickLine={false} axisLine={false} />
                                    <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={fmtK} width={60} />
                                    <Tooltip
                                        contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }}
                                        labelStyle={{ color: '#94a3b8' }}
                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                        formatter={(v: any, name: any) => [`₹${fmt(v ?? 0)}`, name === 'revenue' ? 'Revenue' : name === 'purchases' ? 'Purchases' : name] as any}
                                    />
                                    <ReferenceLine y={0} stroke="#6b7280" strokeDasharray="4 4" />
                                    <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} fill="url(#greenGrad)" name="revenue" />
                                    <Area type="monotone" dataKey="purchases" stroke="#f43f5e" strokeWidth={2} fill="url(#redGrad)" name="purchases" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="mt-4 flex items-center gap-6 text-sm">
                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500" /><span className="text-text-secondary">Revenue (collected)</span></div>
                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-rose-500" /><span className="text-text-secondary">Purchases (paid)</span></div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── THE ARCHITECT ── */}
            {architect.length > 0 && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-visible">
                    <div className="absolute -top-20 -left-20 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-3 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-2xl">
                                <Brain className="w-6 h-6 text-purple-400" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-text-primary">The Architect</h2>
                                <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Business-Specific Intelligence</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {architect.map(item => {
                                const styles = { high: 'border-rose-500/30 bg-rose-500/5', medium: 'border-amber-500/30 bg-amber-500/5', low: 'border-emerald-500/30 bg-emerald-500/5' };
                                const iconColors = { high: 'text-rose-400', medium: 'text-amber-400', low: 'text-emerald-400' };
                                const Icon = item.priority === 'high' ? AlertOctagon : item.priority === 'medium' ? AlertTriangle : CheckCircle;
                                return (
                                    <div key={item.id} className={`p-5 rounded-3xl border ${styles[item.priority]} hover:scale-[1.02] transition-all`}>
                                        <div className="flex items-start gap-4">
                                            <div className={`p-2.5 rounded-xl bg-white/5 ${iconColors[item.priority]}`}>
                                                <Icon className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-text-primary mb-1">{item.title}</h3>
                                                <p className="text-sm text-text-secondary leading-relaxed">{item.message}</p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* ── HEALTH GAUGE + MILESTONES ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="card-premium p-8 rounded-[40px] flex flex-col items-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-10"><Shield className="w-24 h-24 text-brand-primary" /></div>
                    <h2 className="text-xl font-bold text-text-primary mb-6 self-start">Business Health</h2>
                    <div className="relative w-72 h-44">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <defs>
                                    <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="0">
                                        <stop offset="0%" stopColor="#f43f5e" />
                                        <stop offset="50%" stopColor="#fbbf24" />
                                        <stop offset="100%" stopColor="#10b981" />
                                    </linearGradient>
                                </defs>
                                <Pie data={[{ value: healthScore }, { value: 100 - healthScore }]}
                                    cx="50%" cy="100%" startAngle={180} endAngle={0}
                                    innerRadius={90} outerRadius={110} paddingAngle={0} dataKey="value" stroke="none">
                                    <Cell fill="url(#gaugeGrad)" />
                                    <Cell fill="rgba(255,255,255,0.05)" />
                                </Pie>
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
                            <span className="text-6xl font-black text-text-primary tracking-tighter">{healthScore}</span>
                            <span className={`text-xs font-black uppercase tracking-[0.2em] mt-2 ${HEALTH_COLORS[healthLabel]}`}>{healthLabel}</span>
                        </div>
                    </div>
                    {health && (
                        <div className="grid grid-cols-2 gap-3 w-full mt-8">
                            {[
                                { label: 'Cash', val: health.breakdown.cashScore, max: 20 },
                                { label: 'Receivables', val: health.breakdown.receivablesScore, max: 20 },
                                { label: 'Payables', val: health.breakdown.payablesScore, max: 15 },
                                { label: 'Growth', val: health.breakdown.growthScore, max: 20 },
                                { label: 'Inventory', val: health.breakdown.inventoryScore, max: 10 },
                                { label: 'Diversity', val: health.breakdown.diversificationScore, max: 15 },
                            ].map(f => (
                                <div key={f.label} className="p-3 bg-white/5 rounded-2xl border border-white/5">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-[9px] uppercase font-bold tracking-wider text-text-tertiary">{f.label}</span>
                                        <span className="text-[9px] font-black text-text-tertiary">{f.val}/{f.max}</span>
                                    </div>
                                    <div className="w-full h-1.5 rounded-full bg-white/10">
                                        <div className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-500"
                                            style={{ width: `${(f.val / f.max) * 100}%` }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="lg:col-span-2 card-premium p-8 rounded-[40px]">
                    <h2 className="text-xl font-bold text-text-primary mb-6 flex items-center gap-3">
                        <Trophy className="w-6 h-6 text-yellow-400" />
                        Milestones & Badges
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {milestones.map((b) => (
                            <div key={b.id} className="flex items-center gap-5 p-5 bg-white/5 rounded-[28px] border border-white/5 hover:bg-white/[0.08] transition-colors cursor-default group">
                                <div className="text-4xl bg-surface p-4 rounded-2xl shadow-inner group-hover:scale-110 transition-transform">{b.icon}</div>
                                <div>
                                    <h3 className="font-bold text-white text-lg">{b.name}</h3>
                                    <p className="text-sm text-text-secondary">{b.desc}</p>
                                </div>
                            </div>
                        ))}
                        {milestones.length === 0 && (
                            <div className="col-span-2 p-12 text-center border-2 border-dashed border-white/5 rounded-[28px]">
                                <p className="text-text-tertiary italic">Keep building your business to unlock achievements.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── STRATEGIC INSIGHTS ── */}
            {strategic && ov && (
                <div className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 rounded-2xl">
                            <Zap className="w-5 h-5 text-violet-400" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-text-primary tracking-tight">Strategic Insights</h2>
                            <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Last 12 Months Performance</p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-violet-600/20 via-purple-600/10 to-fuchsia-600/20 border border-violet-500/20 group hover:border-violet-500/40 transition-all duration-500">
                            <div className="absolute -top-16 -right-16 w-48 h-48 bg-violet-500/10 rounded-full blur-3xl" />
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 bg-violet-500/20 rounded-xl"><TrendingUp className="w-5 h-5 text-violet-600 dark:text-violet-400" /></div>
                                    <span className="text-[10px] font-black text-violet-700 dark:text-violet-300/70 uppercase tracking-[0.2em]">Avg Monthly Revenue</span>
                                </div>
                                <div className="text-3xl font-black text-violet-950 dark:text-violet-200 tracking-tighter">₹{fmt(strategic.avgMonthlyRevenue)}</div>
                                <p className="mt-2 text-xs text-violet-800 dark:text-violet-300/50">From invoices (12M avg)</p>
                            </div>
                        </div>
                        <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-rose-600/20 via-red-600/10 to-orange-600/20 border border-rose-500/20 group hover:border-rose-500/40 transition-all duration-500">
                            <div className="absolute -top-16 -right-16 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl" />
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 bg-rose-500/20 rounded-xl"><ShoppingCart className="w-5 h-5 text-rose-600 dark:text-rose-400" /></div>
                                    <span className="text-[10px] font-black text-rose-700 dark:text-rose-300/70 uppercase tracking-[0.2em]">Avg Monthly Purchases</span>
                                </div>
                                <div className="text-3xl font-black text-rose-950 dark:text-rose-200 tracking-tighter">₹{fmt(strategic.avgMonthlyPurchases)}</div>
                                <p className="mt-2 text-xs text-rose-800 dark:text-rose-300/50">From purchase bills (12M)</p>
                            </div>
                        </div>
                        <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-emerald-600/20 via-green-600/10 to-teal-600/20 border border-emerald-500/20 group hover:border-emerald-500/40 transition-all duration-500">
                            <div className="absolute -top-16 -right-16 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl" />
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 bg-emerald-500/20 rounded-xl"><Target className="w-5 h-5 text-emerald-600 dark:text-emerald-400" /></div>
                                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300/70 uppercase tracking-[0.2em]">Gross Profit</span>
                                </div>
                                <div className={`text-3xl font-black tracking-tighter ${ov.grossProfit >= 0 ? 'text-emerald-950 dark:text-emerald-200' : 'text-rose-950 dark:text-rose-300'}`}>
                                    {ov.grossProfit >= 0 ? '+' : ''}₹{fmt(ov.grossProfit)}
                                </div>
                                <p className="mt-2 text-xs text-emerald-800 dark:text-emerald-300/50">Collection rate: {(ov.collectionRate * 100).toFixed(1)}%</p>
                            </div>
                        </div>
                        {strategic.strategicPeak && (
                            <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-amber-600/20 via-orange-600/10 to-yellow-600/20 border border-amber-500/20 group hover:border-amber-500/40 transition-all duration-500">
                                <div className="absolute -top-16 -right-16 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl" />
                                <div className="relative z-10">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="p-2.5 bg-amber-500/20 rounded-xl"><Award className="w-5 h-5 text-amber-600 dark:text-amber-400" /></div>
                                        <span className="text-[10px] font-black text-amber-700 dark:text-amber-300/70 uppercase tracking-[0.2em]">Strategic Peak</span>
                                    </div>
                                    <div className="text-2xl font-black text-amber-950 dark:text-amber-200 tracking-tight">{strategic.strategicPeak.month}</div>
                                    <div className="mt-2 text-sm text-amber-800 dark:text-amber-300/70">Net profit: ₹{fmt(strategic.strategicPeak.profit)}</div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── PRODUCT INTELLIGENCE ── */}
            {topProducts.length > 0 && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-hidden">
                    <div className="absolute -top-20 -left-20 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-3 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 rounded-2xl">
                                <Package className="w-6 h-6 text-blue-400" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-text-primary">Product Intelligence</h2>
                                <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Top Products by Revenue • 12 Months</p>
                            </div>
                        </div>
                        <div className="space-y-3">
                            {topProducts.map((p, i) => (
                                <div key={String(p.id)} className="flex items-center gap-4 group">
                                    <div className="w-6 text-[10px] font-black text-text-tertiary text-right flex-shrink-0">{i + 1}</div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-sm font-bold text-text-primary truncate">{p.name}</span>
                                            <span className="text-sm font-black text-text-primary ml-4 flex-shrink-0">₹{fmt(p.revenue)}</span>
                                        </div>
                                        <div className="w-full h-2 rounded-full bg-white/5">
                                            <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-500"
                                                style={{ width: `${(p.revenue / maxProductRevenue) * 100}%` }} />
                                        </div>
                                        <div className="flex gap-4 mt-1">
                                            <span className="text-[10px] text-text-tertiary">Qty sold: {Math.round(p.qtySold)}</span>
                                            {p.currentStock !== null && (
                                                <span className="text-[10px] text-text-tertiary">Stock: {Math.round(p.currentStock)}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ── CLIENT RADAR ── */}
            {scatterData.length > 0 && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-hidden">
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-3 bg-gradient-to-br from-teal-500/20 to-emerald-500/20 rounded-2xl">
                                <Users className="w-6 h-6 text-teal-400" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-text-primary">Client Radar</h2>
                                <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Revenue vs Collection Rate • Bubble = Invoice Count</p>
                            </div>
                        </div>
                        <div className="h-72">
                            <ResponsiveContainer width="100%" height="100%">
                                <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                                    <XAxis dataKey="x" name="Invoiced" tickFormatter={fmtK} tick={{ fill: '#6b7280', fontSize: 10 }} tickLine={false} axisLine={false} label={{ value: 'Total Invoiced', fill: '#6b7280', fontSize: 10, position: 'insideBottom', offset: -10 }} />
                                    <YAxis dataKey="y" name="Collection %" domain={[0, 100]} tick={{ fill: '#6b7280', fontSize: 10 }} tickLine={false} axisLine={false} label={{ value: 'Collection %', fill: '#6b7280', fontSize: 10, angle: -90, position: 'insideLeft' }} />
                                    <ZAxis dataKey="z" range={[60, 400]} name="Invoices" />
                                    <Tooltip cursor={false}
                                        contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }}
                                        content={({ payload }) => {
                                            if (!payload || !payload.length) return null;
                                            const d = payload[0].payload;
                                            return (
                                                <div className="p-3 bg-[#1e293b] rounded-xl text-xs">
                                                    <p className="font-bold text-white mb-1">{d.name}</p>
                                                    <p className="text-text-secondary">Invoiced: ₹{fmt(d.x)}</p>
                                                    <p className="text-text-secondary">Collection: {d.y}%</p>
                                                    <p className="text-text-secondary">Invoices: {d.z}</p>
                                                </div>
                                            );
                                        }}
                                    />
                                    <ReferenceLine y={90} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.4} />
                                    <ReferenceLine y={60} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.4} />
                                    <Scatter data={scatterData} fill="#10b981"
                                        shape={(props: any) => {
                                            const { cx, cy, fill } = props;
                                            return <circle cx={cx} cy={cy} r={props.r || 8} fill={props.payload.fill} fillOpacity={0.7} stroke={props.payload.fill} strokeWidth={1.5} />;
                                        }}
                                    />
                                </ScatterChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="flex gap-6 mt-2 justify-center">
                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-emerald-500" /><span className="text-xs text-text-secondary">≥90% collected</span></div>
                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-amber-500" /><span className="text-xs text-text-secondary">60–90%</span></div>
                            <div className="flex items-center gap-2"><div className="w-3 h-3 rounded-full bg-rose-500" /><span className="text-xs text-text-secondary">&lt;60%</span></div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── CAPITAL COSMOLOGY ── */}
            <MoneyFlowChart transactions={transactions} />
        </div>
    );
}
