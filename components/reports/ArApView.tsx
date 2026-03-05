"use client";

import { useState, useEffect } from 'react';
import { fetchArApReport, type ArApReportData } from '@/app/lib/api';
import { ArrowDownLeft, ArrowUpRight, AlertTriangle, Loader2 } from 'lucide-react';

export default function ArApView() {
    const [data, setData] = useState<ArApReportData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchArApReport().then(setData).catch(console.error).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="flex justify-center p-20"><Loader2 className="w-10 h-10 animate-spin text-brand-primary" /></div>;
    if (!data) return null;

    const totalAR = data.ar.reduce((s, row) => s + row.outstanding, 0);
    const totalAP = data.ap.reduce((s, row) => s + row.outstanding, 0);

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Top Summaries */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass p-8 rounded-[32px] border border-emerald-500/20">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-emerald-500/10 rounded-xl">
                            <ArrowDownLeft className="w-5 h-5 text-emerald-500" />
                        </div>
                        <h3 className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Accounts Receivable (You are owed)</h3>
                    </div>
                    <p className="text-4xl font-black text-text-primary tabular-nums tracking-tighter">₹{totalAR.toLocaleString()}</p>
                </div>
                <div className="glass p-8 rounded-[32px] border border-rose-500/20">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-rose-500/10 rounded-xl">
                            <ArrowUpRight className="w-5 h-5 text-rose-500" />
                        </div>
                        <h3 className="text-[10px] font-black text-rose-500 uppercase tracking-[0.2em]">Accounts Payable (You owe)</h3>
                    </div>
                    <p className="text-4xl font-black text-text-primary tabular-nums tracking-tighter">₹{totalAP.toLocaleString()}</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* AR List */}
                <div className="card-premium rounded-[32px] overflow-hidden">
                    <div className="p-6 border-b border-border-base bg-emerald-500/5">
                        <h3 className="text-sm font-black text-emerald-500 uppercase tracking-[0.2em]">Outstanding Receivables</h3>
                    </div>
                    <div className="p-6 space-y-4 max-h-[500px] overflow-y-auto scrollbar-hide">
                        {data.ar.length === 0 ? (
                            <p className="text-center text-text-tertiary text-xs py-8 uppercase tracking-widest font-bold">No Outstanding Invoices</p>
                        ) : data.ar.map(row => (
                            <div key={row.clientId} className="flex justify-between items-center p-4 bg-surface-highlight rounded-2xl hover:bg-surface-hover transition-colors">
                                <div>
                                    <p className="font-bold text-text-primary">{row.name}</p>
                                    {row.overdue > 0 && (
                                        <div className="flex items-center gap-1 mt-1 text-[10px] text-rose-500 font-bold uppercase tracking-widest">
                                            <AlertTriangle className="w-3 h-3" /> Overdue: ₹{row.overdue.toLocaleString()}
                                        </div>
                                    )}
                                </div>
                                <div className="text-right">
                                    <p className="font-black text-emerald-500 tabular-nums">₹{row.outstanding.toLocaleString()}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* AP List */}
                <div className="card-premium rounded-[32px] overflow-hidden">
                    <div className="p-6 border-b border-border-base bg-rose-500/5">
                        <h3 className="text-sm font-black text-rose-500 uppercase tracking-[0.2em]">Outstanding Payables</h3>
                    </div>
                    <div className="p-6 space-y-4 max-h-[500px] overflow-y-auto scrollbar-hide">
                        {data.ap.length === 0 ? (
                            <p className="text-center text-text-tertiary text-xs py-8 uppercase tracking-widest font-bold">No Pending Bills</p>
                        ) : data.ap.map(row => (
                            <div key={row.clientId} className="flex justify-between items-center p-4 bg-surface-highlight rounded-2xl hover:bg-surface-hover transition-colors">
                                <div>
                                    <p className="font-bold text-text-primary">{row.name}</p>
                                    {row.overdue > 0 && (
                                        <div className="flex items-center gap-1 mt-1 text-[10px] text-rose-500 font-bold uppercase tracking-widest">
                                            <AlertTriangle className="w-3 h-3" /> Overdue: ₹{row.overdue.toLocaleString()}
                                        </div>
                                    )}
                                </div>
                                <div className="text-right">
                                    <p className="font-black text-rose-500 tabular-nums">₹{row.outstanding.toLocaleString()}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
