"use client";

import { useState } from 'react';
import { Activity, PieChart, ArrowLeftRight, FileText, Package, Globe } from 'lucide-react';
import { useFirm } from '@/contexts/FirmContext';
import GeneralLedgerView from '@/components/reports/GeneralLedgerView';
import PnLView from '@/components/reports/PnLView';
import ArApView from '@/components/reports/ArApView';
import ClientLedgerView from '@/components/reports/ClientLedgerView';
import InventoryValuationView from '@/components/reports/InventoryValuationView';

type ReportMode = 'GL' | 'PNL' | 'ARAP' | 'LEDGER' | 'INVENTORY';

export default function MasterReportsPage() {
    const [mode, setMode] = useState<ReportMode>('GL');
    const { firms } = useFirm();
    const [isGlobalView, setIsGlobalView] = useState(false);

    const TABS = [
        { id: 'GL', label: 'General Ledger', icon: Activity, desc: 'Live multi-channel transaction feed' },
        { id: 'PNL', label: 'Profit & Loss', icon: PieChart, desc: 'Income vs Expense health check' },
        { id: 'ARAP', label: 'AR / AP Aging', icon: ArrowLeftRight, desc: 'Outstanding payables & receivables' },
        { id: 'LEDGER', label: 'Client Statement', icon: FileText, desc: 'Formal party account ledgers' },
        { id: 'INVENTORY', label: 'Inventory Valuation', icon: Package, desc: 'Asset value of current stock' },
    ] as const;

    return (
        <div className="p-8 space-y-10 max-w-7xl mx-auto pb-24 scrollbar-hide">
            {/* Decorative Background Elements */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
                <div className="absolute top-20 right-20 w-96 h-96 bg-brand-primary/5 rounded-full blur-3xl" />
                <div className="absolute bottom-40 left-10 w-80 h-80 bg-brand-emerald/5 rounded-full blur-3xl" />
            </div>

            <header className="relative z-10 space-y-8">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-gradient-to-br from-brand-primary/20 to-brand-secondary/20 rounded-2xl">
                            <Activity className="w-6 h-6 text-brand-primary" />
                        </div>
                        <div>
                            <h1 className="text-4xl font-black text-text-primary tracking-tighter">BUSINESS INTELLIGENCE HUB</h1>
                            <p className="text-text-secondary font-medium mt-1 uppercase text-[10px] tracking-[0.2em]">Cross-dimensional Financial Synthesis</p>
                        </div>
                    </div>

                    {/* Global View Toggle */}
                    {firms.length > 1 && (
                        <button
                            onClick={() => setIsGlobalView(!isGlobalView)}
                            className={`flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all border ${isGlobalView
                                ? 'bg-brand-primary text-white border-brand-primary/50 shadow-lg shadow-brand-primary/20'
                                : 'bg-surface-highlight text-text-secondary border-border-base hover:bg-surface-hover hover:border-brand-primary/30'
                                }`}
                        >
                            <Globe className="w-4 h-4" />
                            Global View {isGlobalView ? 'On' : 'Off'}
                        </button>
                    )}
                </div>

                {/* Sub-navigation Tabs */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = mode === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setMode(tab.id as ReportMode)}
                                className={`text-left p-4 rounded-2xl transition-all duration-300 border ${isActive
                                    ? 'bg-brand-primary/10 border-brand-primary/50 shadow-lg shadow-brand-primary/10 scale-105 z-10'
                                    : 'bg-surface-highlight border-border-base hover:bg-surface-hover hover:border-brand-primary/30 opacity-70 hover:opacity-100'
                                    }`}
                            >
                                <Icon className={`w-5 h-5 mb-3 ${isActive ? 'text-brand-primary' : 'text-text-tertiary'}`} />
                                <h3 className={`text-sm font-black uppercase tracking-widest ${isActive ? 'text-brand-primary' : 'text-text-secondary'}`}>
                                    {tab.label}
                                </h3>
                                <p className="text-[10px] text-text-tertiary mt-1 hidden sm:block">
                                    {tab.desc}
                                </p>
                            </button>
                        );
                    })}
                </div>
            </header>

            <main className="relative z-10 mt-8">
                {mode === 'GL' && <GeneralLedgerView />}
                {mode === 'PNL' && <PnLView isGlobalView={isGlobalView} />}
                {mode === 'ARAP' && <ArApView isGlobalView={isGlobalView} />}
                {mode === 'LEDGER' && <ClientLedgerView />}
                {mode === 'INVENTORY' && <InventoryValuationView isGlobalView={isGlobalView} />}
            </main>
        </div>
    );
}
