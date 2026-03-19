"use client";
import { toast } from "sonner";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { useFirm } from "@/contexts/FirmContext";
import {
    Plus, Search, ClipboardList, CheckCircle2, Clock,
    XCircle, RefreshCw, Send, FileText, Trash2
} from "lucide-react";

const API = "http://localhost:3456/api";

interface Quote {
    id: number;
    quoteNumber: string;
    date: string;
    validUntil?: string;
    grandTotal: number;
    subtotal: number;
    totalTax: number;
    status: string;
    convertedToInvoiceId?: number;
    notes?: string;
    client?: {
        id: number;
        companyName?: string;
        person?: { name: string };
    };
    // raw query fields
    clientCompanyName?: string;
    clientPersonName?: string;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
    DRAFT: { label: "Draft", cls: "bg-surface-highlight text-text-secondary border border-border-base" },
    SENT: { label: "Sent", cls: "bg-blue-500/10 text-blue-500 border border-blue-500/20" },
    ACCEPTED: { label: "Accepted", cls: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" },
    REJECTED: { label: "Rejected", cls: "bg-rose-500/10 text-rose-500 border border-rose-500/20" },
    CONVERTED: { label: "Converted", cls: "bg-purple-500/10 text-purple-500 border border-purple-500/20" },
};

const STATUS_TABS = ["ALL", "DRAFT", "SENT", "ACCEPTED", "REJECTED", "CONVERTED"] as const;

const fmt = (n: number) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function clientName(q: Quote) {
    return q.client?.companyName || q.client?.person?.name
        || q.clientCompanyName || q.clientPersonName || "—";
}

function isExpired(q: Quote) {
    return q.status !== "CONVERTED" && q.status !== "ACCEPTED"
        && q.validUntil && new Date(q.validUntil) < new Date();
}

export default function QuotesPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [quotes, setQuotes] = useState<Quote[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusTab, setTab] = useState("ALL");
    const [search, setSearch] = useState("");
    const [deletingId, setDeletingId] = useState<number | null>(null);

    useEffect(() => {
        if (currentFirm) {
            load();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [currentFirm, isFirmsLoading]);

    async function load() {
        try {
            setLoading(true);
            const res = await fetch(`${API}/quotes?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setQuotes(Array.isArray(data) ? data : []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function handleDelete(id: number) {
        if (!confirm("Are you sure you want to delete this quote?")) return;
        setDeletingId(id);
        try {
            const res = await fetch(`${API}/quotes/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error("Failed to delete");
            load();
        } catch (e) {
            console.error(e);
            toast.error("Could not delete quote");
        } finally {
            setDeletingId(null);
        }
    }

    const metrics = useMemo(() => {
        let draft = 0, sent = 0, accepted = 0, total = 0;
        quotes.forEach(q => {
            if (q.status === "DRAFT") draft++;
            if (q.status === "SENT") sent++;
            if (q.status === "ACCEPTED") accepted++;
            if (q.status !== "REJECTED" && q.status !== "CONVERTED") total += Number(q.grandTotal);
        });
        return { draft, sent, accepted, total };
    }, [quotes]);

    const filtered = useMemo(() => {
        return quotes.filter(q => {
            if (statusTab !== "ALL" && q.status !== statusTab) return false;
            if (search) {
                const s = search.toLowerCase();
                return q.quoteNumber.toLowerCase().includes(s) || clientName(q).toLowerCase().includes(s);
            }
            return true;
        });
    }, [quotes, statusTab, search]);

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-600/30 border-t-violet-600 rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="space-y-6">

            {/* ── Header */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-text-primary">QUOTE ENGINE</h1>
                    <p className="text-xs tracking-widest font-bold text-text-tertiary mt-1 uppercase">PROPOSALS • PROFORMAS</p>
                </div>
                <button onClick={() => router.push("/quotes/new")}
                    className="flex items-center gap-2 bg-violet-600 text-white px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-widest hover:bg-violet-700 transition shadow-[0_8px_20px_rgba(139,92,246,0.3)]">
                    <Plus className="w-4 h-4" /> New Quote
                </button>
            </div>

            {/* ── Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "ACTIVE QUOTES", value: fmt(metrics.total), icon: ClipboardList, color: "text-text-primary" },
                    { label: "DRAFTS", value: `${metrics.draft}`, icon: Clock, color: "text-text-tertiary" },
                    { label: "SENT", value: `${metrics.sent}`, icon: Send, color: "text-blue-500" },
                    { label: "ACCEPTED", value: `${metrics.accepted}`, icon: CheckCircle2, color: "text-emerald-500" },
                ].map((m, i) => (
                    <div key={i} className="bg-surface rounded-2xl border border-border-base p-5">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase">{m.label}</span>
                            <m.icon className={`w-4 h-4 ${m.color} opacity-60`} />
                        </div>
                        <div className={`text-2xl font-black tracking-tight ${m.color}`}>{m.value}</div>
                    </div>
                ))}
            </div>

            {/* ── Filters */}
            <div className="flex items-center gap-3 flex-wrap">
                <div className="flex bg-surface rounded-xl border border-border-base p-1.5 gap-1 overflow-x-auto hide-scroll-indicator">
                    {STATUS_TABS.map(s => (
                        <button key={s} onClick={() => setTab(s)}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${statusTab === s ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface-highlight hover:text-text-primary"
                                }`}>
                            {s === "ALL" ? "All" : STATUS_META[s]?.label || s}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 min-w-48">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search quote # or client..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:bg-surface focus:outline-none focus:border-violet-500 transition-colors" />
                </div>
                <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface-highlight px-3 py-1.5 rounded-full border border-border-base">{filtered.length} quote{filtered.length !== 1 ? "s" : ""}</span>
            </div>

            {/* ── Table */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight border-b border-border-base">
                            {["Quote #", "Date", "Valid Until", "Client", "Amount", "Status", ""].map((h, i) => (
                                <th key={i} className={`text-[10px] font-black tracking-widest text-text-tertiary uppercase px-5 py-4 ${i === 4 ? "text-right" : "text-left"}`}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(q => {
                            const meta = STATUS_META[q.status] || STATUS_META.DRAFT;
                            const expired = isExpired(q);
                            return (
                                <tr key={q.id} onClick={() => router.push(`/quotes/${q.id}`)}
                                    className="border-b border-border-base hover:bg-surface-hover cursor-pointer transition-colors group">
                                    <td className="px-5 py-4 text-violet-500 font-mono text-sm font-bold">{q.quoteNumber}</td>
                                    <td className="px-5 py-4 text-text-secondary text-sm font-bold">{fmtDate(q.date)}</td>
                                    <td className="px-5 py-4 text-sm font-bold">
                                        {q.validUntil ? (
                                            <span className={expired ? "text-rose-500" : "text-text-tertiary"}>{fmtDate(q.validUntil)}</span>
                                        ) : <span className="text-text-tertiary opacity-50">—</span>}
                                    </td>
                                    <td className="px-5 py-4 text-text-primary font-bold text-sm">{clientName(q)}</td>
                                    <td className="px-5 py-4 text-right text-text-primary font-mono text-base font-bold">{fmt(q.grandTotal)}</td>
                                    <td className="px-5 py-4">
                                        <div className="flex items-center gap-1.5">
                                            <span className={`px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase ${meta.cls}`}>{meta.label}</span>
                                            {expired && <span className="px-1.5 py-0.5 rounded text-[9px] font-black tracking-widest bg-rose-500/10 text-rose-500 border border-rose-500/20">EXPIRED</span>}
                                            {q.convertedToInvoiceId && (
                                                <button onClick={e => { e.stopPropagation(); router.push(`/invoices/${q.convertedToInvoiceId}`); }}
                                                    className="p-1 hover:bg-surface-highlight rounded transition-colors" title="View Invoice">
                                                    <FileText className="w-4 h-4 text-text-tertiary" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-5 py-4 text-right" onClick={e => e.stopPropagation()}>
                                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {q.status === "ACCEPTED" && !q.convertedToInvoiceId && (
                                                <button onClick={() => router.push(`/quotes/${q.id}?convert=1`)}
                                                    className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest bg-violet-500/10 text-violet-500 border border-violet-500/20 hover:bg-violet-500 hover:text-white transition-colors">
                                                    → Invoice
                                                </button>
                                            )}
                                            {/* Delete */}
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDelete(q.id); }}
                                                disabled={deletingId === q.id}
                                                className="p-2 hover:bg-rose-500/10 rounded-xl transition-colors text-rose-500 border border-transparent hover:border-rose-500/20 disabled:opacity-50"
                                                title="Delete Quote"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {filtered.length === 0 && (
                    <div className="text-center py-20 text-text-tertiary">
                        <ClipboardList className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p className="font-bold">{search || statusTab !== "ALL" ? "No quotes match your filters." : "No quotes yet. Create your first proposal!"}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
