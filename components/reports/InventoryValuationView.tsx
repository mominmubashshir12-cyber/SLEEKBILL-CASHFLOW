"use client";

import { useState, useEffect } from 'react';
import { fetchInventoryValuation, type InventoryValuationData } from '@/app/lib/api';
import { Package, TrendingUp, Loader2 } from 'lucide-react';

export default function InventoryValuationView() {
    const [data, setData] = useState<InventoryValuationData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchInventoryValuation().then(setData).catch(console.error).finally(() => setLoading(false));
    }, []);

    if (loading) return <div className="flex justify-center p-20"><Loader2 className="w-10 h-10 animate-spin text-brand-primary" /></div>;
    if (!data) return null;

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Top Summaries */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="glass p-8 rounded-[32px] border border-brand-secondary/20 bg-gradient-to-br from-brand-secondary/5 to-transparent">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-brand-secondary/10 rounded-xl">
                            <Package className="w-5 h-5 text-brand-secondary" />
                        </div>
                        <h3 className="text-[10px] font-black text-brand-secondary uppercase tracking-[0.2em]">Total Inventory Asset Value</h3>
                    </div>
                    <p className="text-5xl font-black text-text-primary tabular-nums tracking-tighter">₹{data.totalValuation.toLocaleString()}</p>
                    <p className="text-xs text-text-tertiary mt-2">Calculated heavily based on purchase cost of stock on hand.</p>
                </div>

                <div className="glass p-8 rounded-[32px] border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-2 bg-emerald-500/10 rounded-xl">
                            <TrendingUp className="w-5 h-5 text-emerald-500" />
                        </div>
                        <h3 className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">Potential Retail Revenue</h3>
                    </div>
                    <p className="text-5xl font-black text-text-primary tabular-nums tracking-tighter">₹{data.totalPotentialRevenue.toLocaleString()}</p>
                    <p className="text-xs text-text-tertiary mt-2">Revenue if all current stock is sold at standard selling price.</p>
                </div>
            </div>

            {/* Top Products Table */}
            <div className="card-premium rounded-[32px] overflow-hidden">
                <div className="p-6 border-b border-border-base flex justify-between items-center bg-surface-highlight/20">
                    <h3 className="text-sm font-black text-text-primary uppercase tracking-[0.2em]">Top Products By Asset Valuation</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] bg-surface-highlight/50">
                            <tr>
                                <th className="px-8 py-5">Product Name</th>
                                <th className="px-8 py-5">SKU</th>
                                <th className="px-8 py-5 text-right">Stock Qty</th>
                                <th className="px-8 py-5 text-right">Asset Value (Cost)</th>
                                <th className="px-8 py-5 text-right">Retail Value</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border-base">
                            {data.topProducts.map((p, i) => (
                                <tr key={p.id} className="hover:bg-surface-hover/50 transition-colors">
                                    <td className="px-8 py-5 font-bold text-brand-primary">{p.name}</td>
                                    <td className="px-8 py-5 text-text-secondary text-sm font-mono">{p.sku || '-'}</td>
                                    <td className="px-8 py-5 text-right font-black text-text-primary">{p.stockQuantity}</td>
                                    <td className="px-8 py-5 text-right font-bold text-emerald-500">₹{p.costValue.toLocaleString()}</td>
                                    <td className="px-8 py-5 text-right font-black text-brand-secondary tabular-nums text-lg">₹{p.retailValue.toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
