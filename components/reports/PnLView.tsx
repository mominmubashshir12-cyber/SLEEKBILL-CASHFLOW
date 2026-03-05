"use client";

import { useState, useEffect } from 'react';
import { fetchPnLReport, type PnLReportData } from '@/app/lib/api';
import { Calendar, TrendingUp, TrendingDown, ArrowRight, Loader2, PieChart } from 'lucide-react';

export default function PnLView() {
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [data, setData] = useState<PnLReportData | null>(null);
    const [loading, setLoading] = useState(false);
    const [viewMode, setViewMode] = useState<'ACCRUAL' | 'CASH'>('ACCRUAL');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const res = await fetchPnLReport({ startDate, endDate });
            setData(res);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const handleGenerate = (e: React.FormEvent) => {
        e.preventDefault();
        loadData();
    };

    const currentData = viewMode === 'ACCRUAL' ? data?.accrual : data?.cash;

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Filter Section */}
            <div className="card-premium p-8 rounded-[32px]">
                <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                    <div className="space-y-3">
                        <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] ml-1">
                            <Calendar className="w-3 h-3" /> Start Date
                        </label>
                        <input type="date" className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:bg-surface-hover focus:border-brand-primary/50 outline-none transition-all"
                            value={startDate} onChange={e => setStartDate(e.target.value)} />
                    </div>
                    <div className="space-y-3">
                        <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] ml-1">
                            <Calendar className="w-3 h-3" /> End Date
                        </label>
                        <input type="date" className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:bg-surface-hover focus:border-brand-primary/50 outline-none transition-all"
                            value={endDate} onChange={e => setEndDate(e.target.value)} />
                    </div>
                    <button type="submit" disabled={loading}
                        className="h-[54px] bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-brand-primary/20 transition-all active:scale-95 flex items-center justify-center gap-2">
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Calculate P&L <ArrowRight className="w-4 h-4" /></>}
                    </button>
                </form>
            </div>

            {/* View Mode Toggle */}
            <div className="flex justify-center">
                <div className="flex bg-surface-highlight p-1.5 rounded-2xl border border-border-base">
                    <button onClick={() => setViewMode('ACCRUAL')}
                        className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all ${viewMode === 'ACCRUAL' ? 'bg-brand-primary text-white shadow-lg' : 'text-text-secondary hover:text-text-primary'}`}>
                        Accrual Basis
                    </button>
                    <button onClick={() => setViewMode('CASH')}
                        className={`px-8 py-3 rounded-xl text-xs font-black uppercase tracking-[0.2em] transition-all ${viewMode === 'CASH' ? 'bg-brand-primary text-white shadow-lg' : 'text-text-secondary hover:text-text-primary'}`}>
                        Cash Basis
                    </button>
                </div>
            </div>

            {/* Results */}
            {currentData && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="glass p-8 rounded-[32px] border border-emerald-500/20">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-emerald-500/10 rounded-xl">
                                <TrendingUp className="w-5 h-5 text-emerald-500" />
                            </div>
                            <h3 className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Total Income</h3>
                        </div>
                        <p className="text-4xl font-black text-text-primary tabular-nums tracking-tighter">₹{currentData.income.toLocaleString()}</p>
                        <p className="text-xs text-text-tertiary mt-2 font-medium">
                            {viewMode === 'ACCRUAL' ? 'Total Invoiced to Clients' : 'Actual Cash Received'}
                        </p>
                    </div>

                    <div className="glass p-8 rounded-[32px] border border-rose-500/20">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-rose-500/10 rounded-xl">
                                <TrendingDown className="w-5 h-5 text-rose-500" />
                            </div>
                            <h3 className="text-[10px] font-black text-rose-500 uppercase tracking-[0.2em]">Total Expenses</h3>
                        </div>
                        <p className="text-4xl font-black text-text-primary tabular-nums tracking-tighter">₹{currentData.expense.toLocaleString()}</p>
                        <p className="text-xs text-text-tertiary mt-2 font-medium">
                            {viewMode === 'ACCRUAL' ? 'Total Billed by Vendors' : 'Actual Cash Paid Out'}
                        </p>
                    </div>

                    <div className="glass p-8 rounded-[32px] bg-gradient-to-br from-brand-primary/5 to-transparent border border-brand-primary/20">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-2 bg-brand-primary/10 rounded-xl">
                                <PieChart className="w-5 h-5 text-brand-primary" />
                            </div>
                            <h3 className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em]">Net Profit</h3>
                        </div>
                        <p className={`text-5xl font-black tabular-nums tracking-tighter ${currentData.profit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {currentData.profit >= 0 ? '+' : ''}₹{currentData.profit.toLocaleString()}
                        </p>
                        <div className={`mt-4 inline-flex items-center px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-[0.2em] ${currentData.profit >= 0 ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                            {currentData.profit >= 0 ? 'PROFITABLE' : 'LOSS'}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
