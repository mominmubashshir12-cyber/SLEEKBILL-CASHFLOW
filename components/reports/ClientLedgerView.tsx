"use client";

import { useState, useEffect } from 'react';
import { fetchClientLedger, type ClientLedgerData } from '@/app/lib/api';
import { fetchClients, type Client } from '@/app/lib/api';
import SearchableSelect from '@/components/SearchableSelect';
import { useFirm } from '@/contexts/FirmContext';
import { FileText, Loader2, ArrowRight } from 'lucide-react';

export default function ClientLedgerView() {
    const { currentFirm } = useFirm();
    const [clients, setClients] = useState<Client[]>([]);
    const [clientId, setClientId] = useState('');
    const [data, setData] = useState<ClientLedgerData | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (currentFirm) {
            fetchClients({ firmId: currentFirm.id }).then(setClients).catch(console.error);
        }
    }, [currentFirm]);

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!clientId || !currentFirm) return;
        setLoading(true);
        try {
            const res = await fetchClientLedger(parseInt(clientId), currentFirm.id);
            setData(res);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Filter */}
            <div className="card-premium p-8 rounded-[32px]">
                <form onSubmit={handleGenerate} className="flex flex-col md:flex-row gap-6 items-end">
                    <div className="flex-1 space-y-3">
                        <label className="flex items-center gap-2 text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] ml-1">
                            Select Party
                        </label>
                        <SearchableSelect
                            options={clients.map(c => ({ id: c.id, name: c.companyName || c.person?.name || 'Unknown' }))}
                            value={clientId ? parseInt(clientId) : null}
                            onChange={(val) => setClientId(val ? val.toString() : '')}
                            placeholder="Search Clients & Vendors"
                        />
                    </div>
                    <button type="submit" disabled={loading || !clientId}
                        className="h-[54px] px-8 bg-brand-primary hover:bg-brand-primary/90 disabled:opacity-50 text-white font-black text-xs uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-brand-primary/20 transition-all active:scale-95 flex items-center gap-2">
                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Generate Statement <ArrowRight className="w-4 h-4" /></>}
                    </button>
                </form>
            </div>

            {/* Statement Result */}
            {data && (
                <div className="card-premium rounded-[40px] p-8 overflow-hidden relative">
                    <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                        <FileText className="w-32 h-32 text-brand-primary" />
                    </div>

                    <div className="flex justify-between items-end border-b border-border-base pb-8 mb-8 relative z-10">
                        <div>
                            <h2 className="text-3xl font-black text-text-primary tracking-tight">{data.client.name}</h2>
                            <p className="text-xs text-brand-primary font-bold uppercase tracking-[0.2em] mt-2">Formal Account Statement</p>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Closing Balance</p>
                            <p className={`text-4xl font-black tabular-nums tracking-tighter ${data.closingBalance > 0 ? 'text-emerald-500' : data.closingBalance < 0 ? 'text-rose-500' : 'text-text-primary'}`}>
                                {data.closingBalance > 0 ? '+' : ''}₹{data.closingBalance.toLocaleString()}
                            </p>
                            <p className="text-[10px] font-bold text-text-secondary uppercase mt-1">
                                {data.closingBalance > 0 ? '(They owe you)' : data.closingBalance < 0 ? '(You owe them)' : 'Settled'}
                            </p>
                        </div>
                    </div>

                    <div className="overflow-x-auto relative z-10">
                        <table className="w-full text-left">
                            <thead className="text-[10px] font-black text-text-tertiary uppercase tracking-[0.2em] bg-surface-highlight/50">
                                <tr>
                                    <th className="px-6 py-4 rounded-l-xl">Date</th>
                                    <th className="px-6 py-4">Ref / Note</th>
                                    <th className="px-6 py-4 text-right">Debit (₹)</th>
                                    <th className="px-6 py-4 text-right">Credit (₹)</th>
                                    <th className="px-6 py-4 text-right rounded-r-xl">Balance (₹)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-base">
                                {data.entries.length === 0 && (
                                    <tr><td colSpan={5} className="py-10 text-center text-text-tertiary font-bold">No records found for this party.</td></tr>
                                )}
                                {data.entries.map((ent, i) => (
                                    <tr key={i} className="hover:bg-surface-hover/50 transition-colors group">
                                        <td className="px-6 py-4 text-sm font-bold text-text-secondary tabular-nums">
                                            {new Date(ent.date).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-text-primary">{ent.ref}</div>
                                            <div className="text-[10px] text-text-tertiary uppercase tracking-widest mt-0.5">{ent.type.replace('_', ' ')}</div>
                                            {ent.note && <div className="text-xs text-text-secondary italic mt-1">{ent.note}</div>}
                                        </td>
                                        <td className="px-6 py-4 text-right font-black tabular-nums text-text-primary">
                                            {ent.debit > 0 ? ent.debit.toLocaleString() : '-'}
                                        </td>
                                        <td className="px-6 py-4 text-right font-black tabular-nums text-text-primary">
                                            {ent.credit > 0 ? ent.credit.toLocaleString() : '-'}
                                        </td>
                                        <td className={`px-6 py-4 text-right font-black text-lg tabular-nums ${ent.balance > 0 ? 'text-emerald-500' : ent.balance < 0 ? 'text-rose-500' : 'text-text-primary'}`}>
                                            {ent.balance.toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
