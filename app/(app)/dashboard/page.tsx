"use client";

import { useEffect, useState } from 'react';
import { fetchSummary, fetchTransactions, type Transaction } from '@/app/lib/api';
import DashboardCharts from '@/components/DashboardCharts';
import MoneyFlowChart from '@/components/MoneyFlowChart';
import { Wallet, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownLeft, Clock, Banknote, Smartphone } from 'lucide-react';

interface SummaryData {
    currentBalance: number;
    cashBalance?: number;
    upiBalance?: number;
    todayIn: number;
    todayOut: number;
}

export default function DashboardPage() {
    const [summary, setSummary] = useState<SummaryData | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);

    async function loadData() {
        try {
            setLoading(true);
            const todayStr = new Date().toISOString().split('T')[0];
            const [sumData, txData] = await Promise.all([
                fetchSummary(),
                fetchTransactions({ startDate: todayStr, endDate: todayStr })
            ]);
            setSummary(sumData);
            setTransactions(txData);
        } catch (e) {
            console.error("Dashboard load failed", e);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    if (loading && !summary) {
        return (
            <div className="h-full flex items-center justify-center p-8">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-brand-primary/20 border-t-brand-primary rounded-full animate-spin" />
                    <span className="text-text-secondary font-bold tracking-widest text-[10px] uppercase">Booting Command Center...</span>
                </div>
            </div>
        );
    }

    const netChange = (summary?.todayIn || 0) - (summary?.todayOut || 0);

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
                            {summary?.currentBalance?.toLocaleString() || '0'}
                        </span>
                    </div>


                    <p className="mt-4 text-xs font-medium text-text-secondary">
                        Aggregate vault balance across all tracked channels.
                    </p>
                </div>

                {/* Flow Matrix */}
                <div className="space-y-6">
                    {/* Inflow */}
                    <div className="glass p-5 rounded-[32px] flex justify-between items-center hover:bg-white/[0.08] transition-all cursor-default group">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-brand-emerald/10 rounded-2xl group-hover:scale-110 transition-transform">
                                <ArrowUpRight className="w-5 h-5 text-brand-emerald" />
                            </div>
                            <div>
                                <h3 className="text-text-tertiary text-[10px] font-black uppercase tracking-widest">Daily Inflow</h3>
                                <p className="text-2xl font-black text-brand-emerald tabular-nums">+₹{summary?.todayIn?.toLocaleString() || '0'}</p>
                            </div>
                        </div>
                    </div>

                    {/* Outflow */}
                    <div className="glass p-5 rounded-[32px] flex justify-between items-center hover:bg-white/[0.08] transition-all cursor-default group">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-brand-rose/10 rounded-2xl group-hover:scale-110 transition-transform">
                                <ArrowDownLeft className="w-5 h-5 text-brand-rose" />
                            </div>
                            <div>
                                <h3 className="text-text-tertiary text-[10px] font-black uppercase tracking-widest">Daily Outflow</h3>
                                <p className="text-2xl font-black text-brand-rose tabular-nums">-₹{summary?.todayOut?.toLocaleString() || '0'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Pulse Indicator */}
                <div className="card-premium p-8 rounded-[40px] flex flex-col justify-center relative overflow-hidden">
                    {/* Background Glow */}
                    <div className={`absolute inset-0 opacity-10 blur-2xl ${netChange >= 0 ? 'bg-brand-emerald' : 'bg-brand-rose'}`} />

                    <h3 className="relative z-10 text-text-tertiary text-[10px] font-black uppercase tracking-widest mb-4">Pulse Status</h3>
                    <div className="relative z-10 flex items-center gap-3">
                        <div className={`text-4xl font-black tracking-tighter ${netChange >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                            {netChange >= 0 ? '+' : ''}₹{netChange.toLocaleString()}
                        </div>
                        <div className={`px-2 py-1 rounded-lg text-[10px] font-black ${netChange >= 0 ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-rose/10 text-brand-rose'}`}>
                            {netChange >= 0 ? 'NET GAIN' : 'DEFICIT'}
                        </div>
                    </div>
                    <p className="relative z-10 mt-3 text-xs font-semibold text-text-tertiary uppercase tracking-widest">24H Delta Result</p>
                </div>
            </div>

            {/* Analytic Visuals */}
            <DashboardCharts />

            {/* Money Flow Visualizer */}
            <MoneyFlowChart transactions={transactions} />

            {/* Live Feed */}
            <div className="card-premium rounded-[40px] overflow-hidden">
                <div className="p-8 pb-4 flex justify-between items-center">
                    <div>
                        <h2 className="text-xl font-bold text-text-primary tracking-tight">Today's Ledger History</h2>
                        <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mt-1">Live Transaction Stream</p>
                    </div>
                    <div className="px-4 py-1.5 bg-surface-highlight border border-white/5 rounded-full text-[10px] font-black text-text-secondary tracking-widest uppercase">
                        {transactions.length} Nodes Recorded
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
                            {transactions.map((tx) => (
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
                            {transactions.length === 0 && (
                                <tr>
                                    <td colSpan={4} className="px-8 py-20 text-center">
                                        <div className="text-5xl mb-4 opacity-20">📭</div>
                                        <div className="text-text-tertiary text-xs font-black uppercase tracking-[0.3em]">No activity detected on this cycle</div>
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
