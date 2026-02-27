"use client";

import { useState, useEffect } from 'react';
import { API_BASE_URL } from '@/app/lib/api';
import { Search, TrendingUp, TrendingDown, Users, Wallet, ArrowUpRight, ArrowDownRight, MoreHorizontal, Phone, Mail } from 'lucide-react';

interface PartyStats {
    id: number;
    name: string;
    totalIn: number;
    totalOut: number;
    balance: number;
    txCount: number;
}

export default function PartiesLedgerPage() {
    const [parties, setParties] = useState<PartyStats[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    async function loadData() {
        try {
            const res = await fetch(`${API_BASE_URL}/persons`);
            const data = await res.json();
            setParties(data.sort((a: PartyStats, b: PartyStats) => a.name.localeCompare(b.name)));
        } catch (err) {
            console.error('Failed to load parties data', err);
        } finally {
            setLoading(false);
        }
    }

    const filteredParties = parties.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    const getTotalReceivables = () => filteredParties.reduce((sum, p) => sum + p.totalIn, 0);
    const getTotalPayables = () => filteredParties.reduce((sum, p) => sum + p.totalOut, 0);

    // Get color based on party name for avatar
    const getAvatarColor = (name: string) => {
        const colors = [
            'from-blue-500 to-cyan-400',
            'from-emerald-500 to-teal-400',
            'from-orange-500 to-amber-400',
            'from-purple-500 to-pink-400',
            'from-indigo-500 to-violet-400',
            'from-rose-500 to-red-400',
        ];
        const index = name.charCodeAt(0) % colors.length;
        return colors[index];
    };

    return (
        <div className="p-8 space-y-8 max-w-[1920px] mx-auto">
            {/* Header Section */}
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
                <div className="space-y-2">
                    <h1 className="text-4xl font-black text-text-primary tracking-tight">Parties Ledger</h1>
                    <p className="text-text-secondary font-medium max-w-lg">
                        Manage your relationships and monitor financial flows across all your customers and vendors.
                    </p>
                </div>

                <div className="relative group w-full xl:w-96">
                    <div className="absolute inset-0 bg-brand-primary/20 rounded-2xl blur-lg transition-opacity opacity-0 group-focus-within:opacity-100" />
                    <div className="relative flex items-center bg-surface border border-border-base rounded-2xl px-5 py-3 transition-all group-focus-within:border-brand-primary/50 group-focus-within:shadow-lg">
                        <Search className="w-5 h-5 text-text-tertiary group-focus-within:text-brand-primary transition-colors" />
                        <input
                            type="text"
                            placeholder="Search parties..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-transparent border-none outline-none ml-3 text-text-primary placeholder:text-text-tertiary font-medium"
                        />
                    </div>
                </div>
            </div>

            {/* Matrix Stats Dashboard */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Receivables */}
                <div className="relative overflow-hidden bg-surface p-6 rounded-[32px] border border-border-base group hover:border-emerald-500/30 transition-all duration-500">
                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                        <TrendingDown className="w-32 h-32 text-emerald-500 transform rotate-[-15deg]" />
                    </div>
                    <div className="relative">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-emerald-500/10 rounded-2xl">
                                <ArrowDownRight className="w-6 h-6 text-emerald-500" />
                            </div>
                            <h3 className="text-xs font-black text-emerald-600 uppercase tracking-widest">Total Received (IN)</h3>
                        </div>
                        <div className="text-4xl font-black text-text-primary tracking-tighter mb-2">
                            {formatCurrency(getTotalReceivables())}
                        </div>
                        <div className="text-sm font-medium text-text-tertiary">
                            Funds waiting to be collected
                        </div>
                    </div>
                </div>

                {/* Total Payables */}
                <div className="relative overflow-hidden bg-surface p-6 rounded-[32px] border border-border-base group hover:border-rose-500/30 transition-all duration-500">
                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                        <TrendingUp className="w-32 h-32 text-rose-500 transform rotate-[-15deg]" />
                    </div>
                    <div className="relative">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-rose-500/10 rounded-2xl">
                                <ArrowUpRight className="w-6 h-6 text-rose-500" />
                            </div>
                            <h3 className="text-xs font-black text-rose-600 uppercase tracking-widest">Total Paid (OUT)</h3>
                        </div>
                        <div className="text-4xl font-black text-text-primary tracking-tighter mb-2">
                            {formatCurrency(getTotalPayables())}
                        </div>
                        <div className="text-sm font-medium text-text-tertiary">
                            Outstanding payments to vendors
                        </div>
                    </div>
                </div>

                {/* Active Parties */}
                <div className="relative overflow-hidden bg-surface p-6 rounded-[32px] border border-border-base group hover:border-brand-primary/30 transition-all duration-500">
                    <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
                        <Users className="w-32 h-32 text-brand-primary transform rotate-[-15deg]" />
                    </div>
                    <div className="relative">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="p-3 bg-brand-primary/10 rounded-2xl">
                                <Wallet className="w-6 h-6 text-brand-primary" />
                            </div>
                            <h3 className="text-xs font-black text-brand-primary uppercase tracking-widest">Active Network</h3>
                        </div>
                        <div className="text-4xl font-black text-text-primary tracking-tighter mb-2">
                            {filteredParties.length}
                        </div>
                        <div className="text-sm font-medium text-text-tertiary">
                            Total parties with transactions
                        </div>
                    </div>
                </div>
            </div>

            {/* Creative Grid Layout */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 animate-pulse">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                        <div key={i} className="bg-surface h-72 rounded-[32px] border border-border-base opacity-50" />
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6 pb-20">
                    {filteredParties.map((party) => {
                        const totalVolume = party.totalIn + party.totalOut;
                        const inPercentage = totalVolume > 0 ? (party.totalIn / totalVolume) * 100 : 0;
                        const outPercentage = totalVolume > 0 ? (party.totalOut / totalVolume) * 100 : 0;
                        const isNetPositive = party.balance >= 0;

                        return (
                            <div
                                key={party.id}
                                className="group relative bg-surface hover:bg-surface-highlight border border-border-base hover:border-brand-primary/30 rounded-[32px] p-6 transition-all duration-300 hover:scale-[1.02] hover:shadow-xl hover:shadow-brand-primary/5 flex flex-col justify-between h-full"
                            >
                                {/* Top Section: Identity */}
                                <div>
                                    <div className="flex justify-between items-start mb-6">
                                        <div className={`w-16 h-16 rounded-[20px] bg-gradient-to-br ${getAvatarColor(party.name)} flex items-center justify-center shadow-lg shadow-black/5 text-white font-black text-2xl`}>
                                            {party.name.substring(0, 2).toUpperCase()}
                                        </div>
                                        <button className="p-2 rounded-xl hover:bg-black/5 text-text-tertiary hover:text-text-primary transition-colors">
                                            <MoreHorizontal className="w-5 h-5" />
                                        </button>
                                    </div>

                                    <h3 className="text-xl font-bold text-text-primary truncate mb-1" title={party.name}>
                                        {party.name}
                                    </h3>
                                    <div className="flex items-center gap-2 text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-6">
                                        <span className="bg-surface-highlight px-2 py-1 rounded-lg border border-border-base">
                                            {party.txCount} TXS
                                        </span>
                                        <span>•</span>
                                        <span>Last Active: Today</span>
                                    </div>
                                </div>

                                {/* Middle Section: The Numbers */}
                                <div className="space-y-4">
                                    <div className="p-4 rounded-2xl bg-surface-highlight border border-border-base group-hover:bg-surface transition-colors">
                                        <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1">Net Balance</p>
                                        <div className={`text-2xl font-black ${isNetPositive ? 'text-emerald-500' : 'text-rose-500'} tracking-tight`}>
                                            {formatCurrency(party.balance)}
                                        </div>
                                    </div>

                                    {/* Visual Flow Bar */}
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-wider">
                                            <span className="text-emerald-500">IN {Math.round(inPercentage)}%</span>
                                            <span className="text-rose-500">OUT {Math.round(outPercentage)}%</span>
                                        </div>
                                        <div className="h-2 w-full bg-surface-highlight rounded-full overflow-hidden flex">
                                            <div style={{ width: `${inPercentage}%` }} className="h-full bg-emerald-500 transition-all duration-1000" />
                                            <div style={{ width: `${outPercentage}%` }} className="h-full bg-rose-500 transition-all duration-1000" />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {!loading && filteredParties.length === 0 && (
                <div className="text-center py-20 opacity-50">
                    <Users className="w-20 h-20 mx-auto text-text-tertiary mb-6" />
                    <h3 className="text-xl font-bold text-text-primary">No parties found</h3>
                    <p className="text-text-secondary">Try searching for a different name</p>
                </div>
            )}
        </div>
    );
}
