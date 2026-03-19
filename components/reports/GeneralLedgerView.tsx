"use client";

import { useEffect, useState, useMemo } from 'react';
import { fetchTransactions, fetchCategories, fetchPersons, type Transaction, type Category, type Person } from '@/app/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { generateReportPDF } from '@/app/utils/pdfGenerator';
import { useFirm } from '@/contexts/FirmContext';
import { toast } from 'sonner';
import { FileText, Download, PieChart as ChartIcon, Calendar, User, Tag, ArrowRight, Banknote, Smartphone, ArrowUpRight, ArrowDownLeft, Zap, Activity, TrendingUp, TrendingDown, Layers, ArrowUpDown } from 'lucide-react';

export default function ReportsPage() {
    const { currentFirm } = useFirm();
    const [categories, setCategories] = useState<Category[]>([]);
    const [persons, setPersons] = useState<Person[]>([]);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [personId, setPersonId] = useState('');
    const [mode, setMode] = useState<'ALL' | 'CASH' | 'UPI'>('ALL');
    const [flowDirection, setFlowDirection] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
    const [results, setResults] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(false);
    const [executed, setExecuted] = useState(false);
    const [sortOrder, setSortOrder] = useState<'NONE' | 'HIGH' | 'LOW'>('NONE');

    useEffect(() => {
        if (!currentFirm) return;
        Promise.all([fetchCategories(), fetchPersons()]).then(([c, p]) => {
            setCategories(c.sort((a, b) => a.name.localeCompare(b.name)));
            setPersons(p.sort((a, b) => a.name.localeCompare(b.name)));
        });
    }, [currentFirm]);

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentFirm) return;
        setLoading(true);
        try {
            let data = await fetchTransactions({
                limit: 1000,
                startDate: startDate || undefined,
                endDate: endDate || undefined,
                categoryId: categoryId ? parseInt(categoryId) : undefined,
                personId: personId ? parseInt(personId) : undefined,
                firmId: currentFirm.id,
            });

            // Filter Channel Logic
            if (mode === 'CASH') {
                data = data.filter(t => !t.txType.name.toLowerCase().includes('upi'));
            } else if (mode === 'UPI') {
                data = data.filter(t => t.txType.name.toLowerCase().includes('upi'));
            }

            // Filter Flow Direction (Income/Expense)
            if (flowDirection === 'IN') {
                data = data.filter(t => t.txType.direction === 'IN');
            } else if (flowDirection === 'OUT') {
                data = data.filter(t => t.txType.direction === 'OUT');
            }

            setResults(data);
            setExecuted(true);
        } catch (e) { toast.error("Failed to generate report"); } finally { setLoading(false); }
    };

    // Sort results based on sortOrder
    const sortedResults = useMemo(() => {
        if (sortOrder === 'NONE') return results;
        return [...results].sort((a, b) => {
            const amountA = Math.abs(a.amount);
            const amountB = Math.abs(b.amount);
            return sortOrder === 'HIGH' ? amountB - amountA : amountA - amountB;
        });
    }, [results, sortOrder]);

    const totalIn = results.reduce((sum, t) => t.signedAmount > 0 ? sum + t.signedAmount : sum, 0);
    const totalOut = results.reduce((sum, t) => t.signedAmount < 0 ? sum + Math.abs(t.signedAmount) : sum, 0);
    const net = results.reduce((sum, t) => sum + t.signedAmount, 0);

    // Category breakdown for visualization
    const categoryBreakdown = useMemo(() => {
        const breakdown: Record<string, { income: number; expense: number; name: string }> = {};
        results.forEach(t => {
            const catName = t.category?.name || 'Uncategorized';
            if (!breakdown[catName]) {
                breakdown[catName] = { income: 0, expense: 0, name: catName };
            }
            if (t.signedAmount > 0) {
                breakdown[catName].income += t.signedAmount;
            } else {
                breakdown[catName].expense += Math.abs(t.signedAmount);
            }
        });
        return Object.values(breakdown)
            .map(cat => ({ ...cat, total: cat.income + cat.expense }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 6);
    }, [results]);

    const maxCategoryValue = Math.max(...categoryBreakdown.map(c => c.total), 1);

    return (
        <div className="p-8 space-y-10 max-w-7xl mx-auto pb-24 scrollbar-hide">
            {/* Decorative Background Elements */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
                <div className="absolute top-20 right-20 w-96 h-96 bg-brand-primary/5 rounded-full blur-3xl" />
                <div className="absolute bottom-40 left-10 w-80 h-80 bg-brand-emerald/5 rounded-full blur-3xl" />
            </div>

            <header className="relative z-10">
                <div className="flex items-center gap-4 mb-2">
                    <div className="p-3 bg-gradient-to-br from-brand-primary/20 to-brand-secondary/20 rounded-2xl">
                        <Activity className="w-6 h-6 text-brand-primary" />
                    </div>
                    <div>
                        <h1 className="text-4xl font-black text-text-primary tracking-tighter">INTELLIGENCE MATRIX</h1>
                        <p className="text-text-secondary font-medium mt-1 uppercase text-[10px] tracking-[0.2em]">Cross-dimensional Financial Synthesis</p>
                    </div>
                </div>
            </header>

            {/* Filter Hub - Enhanced */}
            <div className="card-premium p-10 rounded-[40px] relative overflow-visible z-20 mt-6">
                <div className="absolute top-0 right-0 p-8 flex flex-col items-end gap-4 z-50">
                    <ChartIcon className="w-16 h-16 text-brand-primary opacity-20" />
                    <button onClick={() => window.location.href = '/reports/gst'} className="flex items-center gap-2 px-5 py-2.5 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 border border-fuchsia-500/20 text-fuchsia-400 font-bold text-xs uppercase tracking-widest rounded-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-fuchsia-500/10">
                        <FileText className="w-4 h-4" /> View GST Reports
                    </button>
                </div>
                <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-brand-primary/10 rounded-full blur-3xl" />

                <form onSubmit={handleGenerate} className="relative z-10 space-y-8">
                    {/* Flow Direction Toggle - NEW */}
                    <div className="space-y-3">
                        <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">
                            <Zap className="w-3 h-3" /> Flow Direction
                        </label>
                        <div className="flex gap-2 p-1.5 bg-surface-highlight rounded-2xl w-fit">
                            {[
                                { value: 'ALL', label: 'All Flows', icon: Layers, color: 'brand-primary' },
                                { value: 'IN', label: 'Income Only', icon: ArrowUpRight, color: 'brand-emerald' },
                                { value: 'OUT', label: 'Expense Only', icon: ArrowDownLeft, color: 'brand-rose' },
                            ].map((option) => {
                                const Icon = option.icon;
                                const isActive = flowDirection === option.value;
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        onClick={() => setFlowDirection(option.value as any)}
                                        className={`
                                            flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-sm transition-all duration-300
                                            ${isActive
                                                ? `bg-${option.color} text-white shadow-lg shadow-${option.color}/30`
                                                : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
                                            }
                                        `}
                                        style={isActive ? {
                                            background: option.value === 'ALL'
                                                ? 'var(--color-brand-primary)'
                                                : option.value === 'IN'
                                                    ? 'var(--color-brand-emerald)'
                                                    : 'var(--color-brand-rose)',
                                            boxShadow: option.value === 'ALL'
                                                ? '0 10px 25px -5px rgba(59, 130, 246, 0.4)'
                                                : option.value === 'IN'
                                                    ? '0 10px 25px -5px rgba(16, 185, 129, 0.4)'
                                                    : '0 10px 25px -5px rgba(244, 63, 94, 0.4)'
                                        } : {}}
                                    >
                                        <Icon className="w-4 h-4" />
                                        <span className="hidden sm:inline">{option.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Main Filters Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-6 items-end">
                        <div className="space-y-3">
                            <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">
                                <Calendar className="w-3 h-3" /> Time Origin
                            </label>
                            <input type="date" className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:bg-surface-hover focus:border-brand-primary/50 outline-none transition-all"
                                value={startDate} onChange={e => setStartDate(e.target.value)} />
                        </div>
                        <div className="space-y-3">
                            <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">
                                <Calendar className="w-3 h-3" /> Time Horizon
                            </label>
                            <input type="date" className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:bg-surface-hover focus:border-brand-primary/50 outline-none transition-all"
                                value={endDate} onChange={e => setEndDate(e.target.value)} />
                        </div>
                        <div className="space-y-3">
                            <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">
                                <Tag className="w-3 h-3" /> Classification
                            </label>
                            <SearchableSelect
                                options={categories}
                                value={categoryId ? parseInt(categoryId) : null}
                                onChange={(val) => setCategoryId(val ? val.toString() : '')}
                                placeholder="All Sectors"
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">
                                <User className="w-3 h-3" /> Operational Actor
                            </label>
                            <SearchableSelect
                                options={persons}
                                value={personId ? parseInt(personId) : null}
                                onChange={(val) => setPersonId(val ? val.toString() : '')}
                                placeholder="All Parties"
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">
                                <Banknote className="w-3 h-3" /> Channel Mode
                            </label>
                            <div className="relative">
                                <select
                                    value={mode}
                                    onChange={(e) => setMode(e.target.value as any)}
                                    className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:bg-surface-hover focus:border-brand-primary/50 outline-none transition-all appearance-none cursor-pointer"
                                >
                                    <option value="ALL">All Channels</option>
                                    <option value="CASH">Liquid Cash</option>
                                    <option value="UPI">Digital UPI</option>
                                </select>
                                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-50">
                                    <ArrowRight className="w-3 h-3 rotate-90" />
                                </div>
                            </div>
                        </div>
                        <button type="submit" disabled={loading}
                            className="h-[54px] bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-brand-primary/20 transition-all active:scale-95 flex items-center justify-center gap-2 hover:shadow-brand-primary/40 hover:shadow-2xl">
                            {loading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <>Sync Data <ArrowRight className="w-4 h-4" /></>
                            )}
                        </button>
                    </div>
                </form>
            </div>

            {/* Matrix Result */}
            {executed && (
                <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 relative z-10">
                    {/* Header with Sort Filter & Export Buttons */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-border-base pb-6">
                        <div>
                            <h2 className="text-2xl font-black text-text-primary tracking-tight">SYNTHESIZED RESULTS</h2>
                            <p className="text-text-tertiary text-xs font-bold uppercase tracking-widest mt-1">
                                {results.length} transactions • {flowDirection === 'ALL' ? 'All Flows' : flowDirection === 'IN' ? 'Income Only' : 'Expense Only'}
                                {sortOrder !== 'NONE' && ` • Sorted: ${sortOrder === 'HIGH' ? 'Highest First' : 'Lowest First'}`}
                            </p>
                        </div>
                        <div className="flex gap-3 flex-wrap">
                            {/* Sort Order Toggle */}
                            <div className="flex gap-1 p-1 bg-surface-highlight rounded-2xl border border-border-base">
                                {[
                                    { value: 'NONE', label: 'Default' },
                                    { value: 'HIGH', label: 'Highest ↑' },
                                    { value: 'LOW', label: 'Lowest ↓' },
                                ].map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setSortOrder(opt.value as any)}
                                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all duration-200
                                            ${sortOrder === opt.value
                                                ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/20'
                                                : 'text-text-secondary hover:text-text-primary hover:bg-surface-hover'
                                            }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                            <button
                                onClick={() => {
                                    const catName = categories.find(c => c.id.toString() === categoryId)?.name;
                                    const perName = persons.find(p => p.id.toString() === personId)?.name;
                                    generateReportPDF(results, { totalIn, totalOut, net }, { startDate, endDate, category: catName, party: perName });
                                }}
                                className="glass px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-[#ff4d4d] hover:bg-[#ff4d4d]/10 transition-all flex items-center gap-3 border border-[#ff4d4d]/20 hover:border-[#ff4d4d]/40 hover:scale-105 active:scale-95"
                            >
                                <FileText className="w-4 h-4" /> Export PDF
                            </button>
                            <a
                                href={`http://localhost:3456/api/export-csv?startDate=${startDate || ''}&endDate=${endDate || ''}&categoryId=${categoryId || ''}&personId=${personId || ''}&firmId=${currentFirm?.id || ''}`}
                                className="glass px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest text-[#00ffa3] hover:bg-[#00ffa3]/10 transition-all flex items-center gap-3 no-underline border border-[#00ffa3]/20 hover:border-[#00ffa3]/40 hover:scale-105 active:scale-95"
                            >
                                <Download className="w-4 h-4" /> Export CSV
                            </a>
                        </div>
                    </div>

                    {/* Aggregate Nodes - Enhanced */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {/* Total Inbound */}
                        <div className="glass p-8 rounded-[32px] relative overflow-hidden group hover:scale-[1.02] transition-all duration-300">
                            <div className="absolute inset-0 bg-gradient-to-br from-brand-emerald/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                            <div className="absolute top-4 right-4">
                                <div className="w-2 h-2 bg-brand-emerald rounded-full animate-pulse" />
                            </div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2 bg-brand-emerald/10 rounded-xl">
                                        <TrendingUp className="w-5 h-5 text-brand-emerald" />
                                    </div>
                                    <h3 className="text-[10px] font-black text-brand-emerald uppercase tracking-[0.2em]">Total Inbound</h3>
                                </div>
                                <p className="text-4xl text-text-primary font-black tabular-nums tracking-tighter">₹{totalIn.toLocaleString()}</p>
                                <div className="mt-4 h-1 bg-brand-emerald/20 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-brand-emerald rounded-full transition-all duration-1000 ease-out"
                                        style={{ width: `${totalIn + totalOut > 0 ? (totalIn / (totalIn + totalOut)) * 100 : 0}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Total Outbound */}
                        <div className="glass p-8 rounded-[32px] relative overflow-hidden group hover:scale-[1.02] transition-all duration-300">
                            <div className="absolute inset-0 bg-gradient-to-br from-brand-rose/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                            <div className="absolute top-4 right-4">
                                <div className="w-2 h-2 bg-brand-rose rounded-full animate-pulse" />
                            </div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2 bg-brand-rose/10 rounded-xl">
                                        <TrendingDown className="w-5 h-5 text-brand-rose" />
                                    </div>
                                    <h3 className="text-[10px] font-black text-brand-rose uppercase tracking-[0.2em]">Total Outbound</h3>
                                </div>
                                <p className="text-4xl text-text-primary font-black tabular-nums tracking-tighter">₹{totalOut.toLocaleString()}</p>
                                <div className="mt-4 h-1 bg-brand-rose/20 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-brand-rose rounded-full transition-all duration-1000 ease-out"
                                        style={{ width: `${totalIn + totalOut > 0 ? (totalOut / (totalIn + totalOut)) * 100 : 0}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Net Result */}
                        <div className={`glass p-8 rounded-[32px] relative overflow-hidden group hover:scale-[1.02] transition-all duration-300`}>
                            <div className={`absolute inset-0 bg-gradient-to-br ${net >= 0 ? 'from-brand-primary/10' : 'from-brand-rose/10'} to-transparent opacity-0 group-hover:opacity-100 transition-opacity`} />
                            <div className="absolute top-4 right-4">
                                <div className={`w-2 h-2 ${net >= 0 ? 'bg-brand-primary' : 'bg-brand-rose'} rounded-full animate-pulse`} />
                            </div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className={`p-2 ${net >= 0 ? 'bg-brand-primary/10' : 'bg-brand-rose/10'} rounded-xl`}>
                                        <Activity className={`w-5 h-5 ${net >= 0 ? 'text-brand-primary' : 'text-brand-rose'}`} />
                                    </div>
                                    <h3 className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em]">Net Result</h3>
                                </div>
                                <p className={`text-4xl font-black tabular-nums tracking-tighter ${net >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                                    {net >= 0 ? '+' : ''}₹{net.toLocaleString()}
                                </p>
                                <div className={`mt-3 inline-flex items-center px-3 py-1 rounded-full text-[10px] font-black ${net >= 0 ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-rose/10 text-brand-rose'}`}>
                                    {net >= 0 ? 'SURPLUS' : 'DEFICIT'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Category Breakdown - NEW */}
                    {categoryBreakdown.length > 0 && (
                        <div className="card-premium p-8 rounded-[32px]">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="p-2 bg-brand-secondary/10 rounded-xl">
                                    <ChartIcon className="w-5 h-5 text-brand-secondary" />
                                </div>
                                <h3 className="text-lg font-black text-text-primary tracking-tight">Category Distribution</h3>
                            </div>
                            <div className="space-y-4">
                                {categoryBreakdown.map((cat, index) => (
                                    <div key={cat.name} className="group">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className="text-sm font-bold text-text-primary">{cat.name}</span>
                                            <div className="flex items-center gap-4 text-xs font-bold">
                                                {cat.income > 0 && (
                                                    <span className="text-brand-emerald">+₹{cat.income.toLocaleString()}</span>
                                                )}
                                                {cat.expense > 0 && (
                                                    <span className="text-brand-rose">-₹{cat.expense.toLocaleString()}</span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="h-3 bg-surface-highlight rounded-full overflow-hidden relative">
                                            {/* Income bar */}
                                            <div
                                                className="absolute left-0 top-0 h-full bg-gradient-to-r from-brand-emerald to-brand-emerald/70 rounded-full transition-all duration-1000 ease-out"
                                                style={{
                                                    width: `${(cat.income / maxCategoryValue) * 100}%`,
                                                    animationDelay: `${index * 100}ms`
                                                }}
                                            />
                                            {/* Expense bar (stacked) */}
                                            <div
                                                className="absolute top-0 h-full bg-gradient-to-r from-brand-rose to-brand-rose/70 rounded-full transition-all duration-1000 ease-out"
                                                style={{
                                                    left: `${(cat.income / maxCategoryValue) * 100}%`,
                                                    width: `${(cat.expense / maxCategoryValue) * 100}%`,
                                                    animationDelay: `${index * 100 + 200}ms`
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center gap-6 mt-6 pt-4 border-t border-border-base">
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 bg-brand-emerald rounded-full" />
                                    <span className="text-xs font-bold text-text-secondary">Income</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="w-3 h-3 bg-brand-rose rounded-full" />
                                    <span className="text-xs font-bold text-text-secondary">Expense</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Channel Spectrum (Creative Split) */}
                    <div className={`grid grid-cols-1 ${mode === 'ALL' ? 'md:grid-cols-2' : ''} gap-8`}>
                        {/* Cash Card */}
                        <div className="card-premium p-8 rounded-[32px] relative overflow-hidden group border border-emerald-500/20 hover:border-emerald-500/40 transition-all">
                            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                                <Banknote className="w-24 h-24 text-emerald-500" />
                            </div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="p-2 bg-emerald-500/10 rounded-xl">
                                        <Banknote className="w-5 h-5 text-emerald-500" />
                                    </div>
                                    <h3 className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Liquid Cash Spectrum</h3>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex justify-between items-end">
                                        <span className="text-xs font-bold text-text-tertiary uppercase tracking-wider">Inflow</span>
                                        <span className="text-xl font-black text-text-primary tabular-nums tracking-tighter">
                                            ₹{results.filter(t => !t.txType.name.toLowerCase().includes('upi') && t.signedAmount > 0).reduce((s, t) => s + t.amount, 0).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-end">
                                        <span className="text-xs font-bold text-text-tertiary uppercase tracking-wider">Outflow</span>
                                        <span className="text-xl font-black text-text-primary/60 tabular-nums tracking-tighter">
                                            ₹{results.filter(t => !t.txType.name.toLowerCase().includes('upi') && t.signedAmount < 0).reduce((s, t) => s + Math.abs(t.amount), 0).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="h-px bg-border-base my-2" />
                                    <div className="flex justify-between items-end">
                                        <span className="text-xs font-black text-emerald-500 uppercase tracking-wider">Net Cash Flow</span>
                                        <span className="text-3xl font-black text-text-primary tabular-nums tracking-tighter">
                                            ₹{results.filter(t => !t.txType.name.toLowerCase().includes('upi')).reduce((s, t) => s + t.signedAmount, 0).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* UPI Card */}
                        <div className="card-premium p-8 rounded-[32px] relative overflow-hidden group border border-blue-500/20 hover:border-blue-500/40 transition-all">
                            <div className="absolute top-0 right-0 p-6 opacity-10 group-hover:opacity-20 transition-opacity">
                                <Smartphone className="w-24 h-24 text-blue-500" />
                            </div>
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="p-2 bg-blue-500/10 rounded-xl">
                                        <Smartphone className="w-5 h-5 text-blue-500" />
                                    </div>
                                    <h3 className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em]">Digital UPI Spectrum</h3>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex justify-between items-end">
                                        <span className="text-xs font-bold text-text-tertiary uppercase tracking-wider">Inflow</span>
                                        <span className="text-xl font-black text-text-primary tabular-nums tracking-tighter">
                                            ₹{results.filter(t => t.txType.name.toLowerCase().includes('upi') && t.signedAmount > 0).reduce((s, t) => s + t.amount, 0).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-end">
                                        <span className="text-xs font-bold text-text-tertiary uppercase tracking-wider">Outflow</span>
                                        <span className="text-xl font-black text-text-primary/60 tabular-nums tracking-tighter">
                                            ₹{results.filter(t => t.txType.name.toLowerCase().includes('upi') && t.signedAmount < 0).reduce((s, t) => s + Math.abs(t.amount), 0).toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="h-px bg-border-base my-2" />
                                    <div className="flex justify-between items-end">
                                        <span className="text-xs font-black text-blue-500 uppercase tracking-wider">Net UPI Flow</span>
                                        <span className="text-3xl font-black text-text-primary tabular-nums tracking-tighter">
                                            ₹{results.filter(t => t.txType.name.toLowerCase().includes('upi')).reduce((s, t) => s + t.signedAmount, 0).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Data Grid - Enhanced */}
                    <div className="card-premium rounded-[40px] overflow-hidden">
                        <div className="p-8 pb-4 flex justify-between items-center border-b border-border-base">
                            <div>
                                <h2 className="text-xl font-bold text-text-primary tracking-tight">Transaction Ledger</h2>
                                <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mt-1">Detailed Record Stream</p>
                            </div>
                            <div className="px-4 py-1.5 bg-surface-highlight border border-border-base rounded-full text-[10px] font-black text-text-secondary tracking-widest uppercase">
                                {results.length} Records
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="text-text-tertiary text-[10px] font-black uppercase tracking-[0.2em] bg-surface-highlight/50">
                                    <tr>
                                        <th className="px-10 py-5">Timestamp</th>
                                        <th className="px-10 py-5">Telemetry Details</th>
                                        <th className="px-10 py-5">Classification</th>
                                        <th className="px-10 py-5">Status</th>
                                        <th className="px-10 py-5 text-right font-black">Delta Result</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border-base">
                                    {sortedResults.map((tx, index) => (
                                        <tr
                                            key={tx.id}
                                            className="hover:bg-surface-hover transition-colors duration-150 group"
                                            style={{ animationDelay: `${index * 30}ms` }}
                                        >
                                            <td className="px-10 py-5 text-text-secondary font-bold tabular-nums">
                                                {new Date(tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </td>
                                            <td className="px-10 py-5 text-text-primary">
                                                <div className="font-black text-lg tracking-tight group-hover:text-brand-primary transition-colors">{tx.person?.name || 'GENERIC NODE'}</div>
                                                <div className="text-[10px] text-text-tertiary font-bold uppercase tracking-widest mt-0.5">{tx.note || 'No metadata attached'}</div>
                                            </td>
                                            <td className="px-10 py-5">
                                                <div className="text-brand-primary font-black text-xs uppercase tracking-widest">{tx.category?.name}</div>
                                                <div className="text-[10px] text-text-tertiary font-bold uppercase tracking-widest">{tx.txType.name}</div>
                                            </td>
                                            <td className="px-10 py-5">
                                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase
                                                    ${tx.signedAmount >= 0
                                                        ? 'bg-brand-emerald/10 text-brand-emerald border border-brand-emerald/20'
                                                        : 'bg-brand-rose/10 text-brand-rose border border-brand-rose/20'
                                                    }`}>
                                                    {tx.signedAmount >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownLeft className="w-3 h-3" />}
                                                    {tx.signedAmount >= 0 ? 'Inflow' : 'Outflow'}
                                                </div>
                                            </td>
                                            <td className={`px-10 py-5 text-right font-black text-xl tabular-nums ${tx.signedAmount >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                                                {tx.signedAmount >= 0 ? '+' : '-'}₹{Math.abs(tx.amount).toLocaleString()}
                                            </td>
                                        </tr>
                                    ))}
                                    {results.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="px-10 py-24 text-center">
                                                <div className="text-5xl mb-4 opacity-20">📊</div>
                                                <div className="text-text-tertiary font-black uppercase tracking-[0.3em]">No data points matched current matrix filters.</div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
