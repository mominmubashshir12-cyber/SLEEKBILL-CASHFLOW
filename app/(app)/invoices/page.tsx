"use client";
import { toast } from "sonner";


import { useState, useEffect, useMemo, useCallback } from "react";

import { useRouter } from "@/hooks/useSafeRouter";

import { useFirm } from "@/contexts/FirmContext";

import {
    Plus, Search, FileText, IndianRupee, TrendingUp,
    AlertTriangle, Download, ChevronDown, Trash2
} from "lucide-react";

import {
    ResponsiveContainer, AreaChart, Area,
    XAxis, YAxis, Tooltip, CartesianGrid
} from "recharts";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const API = "http://localhost:3456/api";

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Invoice {
    id: number;
    invoiceNumber: string;
    date: string;
    dueDate?: string;
    status: string;
    grandTotal: number;
    amountPaid: number;
    balanceDue: number;
    subtotal: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    client?: {
        id: number;
        companyName?: string;
        person?: { name: string };
    };
}

// ─── Date range helpers ────────────────────────────────────────────────────────
function getDateRange(preset: string): { start: string; end: string } {
    const now = new Date();
    const pad = (d: Date) => d.toISOString().split("T")[0];

    switch (preset) {
        case "THIS_MONTH": {
            return { start: pad(new Date(now.getFullYear(), now.getMonth(), 1)), end: pad(now) };
        }
        case "LAST_MONTH": {
            const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const last = new Date(now.getFullYear(), now.getMonth(), 0);
            return { start: pad(first), end: pad(last) };
        }
        case "THIS_QUARTER": {
            const q = Math.floor(now.getMonth() / 3);
            return {
                start: pad(new Date(now.getFullYear(), q * 3, 1)),
                end: pad(now),
            };
        }
        case "THIS_FY": {
            // Indian FY: April to March
            const fyStart = now.getMonth() >= 3
                ? new Date(now.getFullYear(), 3, 1)
                : new Date(now.getFullYear() - 1, 3, 1);
            return { start: pad(fyStart), end: pad(now) };
        }
        default:
            return { start: "", end: "" };
    }
}

// ─── Status helpers ────────────────────────────────────────────────────────────
function getEffectiveStatus(inv: Invoice): string {
    if (inv.status === "PAID" || inv.status === "CANCELLED") return inv.status;
    if (inv.dueDate && new Date(inv.dueDate) < new Date()) return "OVERDUE";
    return inv.status;
}

const STATUS_CLS: Record<string, string> = {
    PAID: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
    PARTIALLY_PAID: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
    UNPAID: "bg-surface-highlight text-text-secondary border border-border-base",
    OVERDUE: "bg-rose-500/10 text-rose-500 border border-rose-500/20",
    CANCELLED: "bg-surface text-text-tertiary border border-border-base opacity-75",
};

const fmtRaw = (n: number) => {
    const parts = n.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
};
const fmt = (n: number) => `₹${fmtRaw(n)}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

// ─── Quick PDF from list ───────────────────────────────────────────────────────
function quickPDF(inv: Invoice) {
    const doc = new jsPDF();
    const clientName = inv.client?.companyName || inv.client?.person?.name || "—";
    doc.setFontSize(18); doc.setFont("helvetica", "bold");
    doc.text("TAX INVOICE", 14, 18);
    doc.setFontSize(10); doc.setFont("helvetica", "normal");
    doc.text(`Invoice No: ${inv.invoiceNumber}`, 14, 28);
    doc.text(`Date: ${fmtDate(inv.date)}`, 14, 34);
    doc.text(`Client: ${clientName}`, 14, 40);
    doc.setFontSize(12); doc.setFont("helvetica", "bold");
    doc.text(`Grand Total: Rs. ${inv.grandTotal.toFixed(2)}`, 14, 52);
    doc.save(`Invoice_${inv.invoiceNumber}.pdf`);
}

// ─── Custom Tooltip ────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }: any) {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-surface rounded-xl border border-border-base px-4 py-3 text-xs shadow-2xl backdrop-blur-md">
            <p className="font-bold text-text-primary mb-2.5 tracking-tight">{label}</p>
            {payload.map((p: any) => (
                <div key={p.dataKey} className="flex items-center gap-2.5 mb-1.5 last:mb-0">
                    <div className="w-2.5 h-2.5 rounded-full shadow-inner" style={{ background: p.color }} />
                    <span className="text-text-secondary capitalize font-medium">{p.name}:</span>
                    <span className="font-mono font-black tracking-widest" style={{ color: p.color }}>
                        ₹{fmtRaw(Number(p.value))}
                    </span>
                </div>
            ))}
        </div>
    );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
const STATUS_TABS = ["ALL", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERDUE"] as const;
const DATE_PRESETS = [
    { label: "This Month", value: "THIS_MONTH" },
    { label: "Last Month", value: "LAST_MONTH" },
    { label: "This Quarter", value: "THIS_QUARTER" },
    { label: "This FY", value: "THIS_FY" },
    { label: "Custom", value: "CUSTOM" },
];

export default function InvoicesPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();

    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusTab, setStatusTab] = useState("ALL");
    const [datePreset, setDatePreset] = useState("THIS_FY");
    const [customStart, setCustomStart] = useState("");
    const [customEnd, setCustomEnd] = useState("");
    const [search, setSearch] = useState("");
    const [showCustom, setShowCustom] = useState(false);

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
            const res = await fetch(`${API}/invoices?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setInvoices(Array.isArray(data) ? data : []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function handleDelete(id: number) {
        if (!confirm("Are you sure you want to delete this invoice? The stock will be restored.")) return;
        setDeletingId(id);
        try {
            const res = await fetch(`${API}/invoices/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error("Failed to delete");
            load();
        } catch (e) {
            console.error(e);
            toast.error("Could not delete invoice");
        } finally {
            setDeletingId(null);
        }
    }

    // ── Derived date bounds
    const { rangeStart, rangeEnd } = useMemo(() => {
        if (datePreset === "CUSTOM") return { rangeStart: customStart, rangeEnd: customEnd };
        const { start, end } = getDateRange(datePreset);
        return { rangeStart: start, rangeEnd: end };
    }, [datePreset, customStart, customEnd]);

    // ── Date-filtered base
    const dateFiltered = useMemo(() => {
        if (!rangeStart && !rangeEnd) return invoices;
        return invoices.filter(inv => {
            const d = inv.date;
            if (rangeStart && d < rangeStart) return false;
            if (rangeEnd && d > rangeEnd) return false;
            return true;
        });
    }, [invoices, rangeStart, rangeEnd]);

    // ── Metrics (from dateFiltered)
    const metrics = useMemo(() => {
        let totalInvoiced = 0, collected = 0, outstanding = 0, overdueCount = 0;
        const now = new Date();
        dateFiltered.forEach(inv => {
            if (inv.status === "CANCELLED") return;
            totalInvoiced += inv.grandTotal;
            collected += inv.amountPaid;
            outstanding += inv.balanceDue;
            if (inv.status !== "PAID" && inv.dueDate && new Date(inv.dueDate) < now) overdueCount++;
        });
        return { totalInvoiced, collected, outstanding, overdueCount };
    }, [dateFiltered]);

    // ── Chart data (last 12 months from full invoice list)
    const chartData = useMemo(() => {
        const months: Record<string, { month: string; invoiced: number; collected: number }> = {};
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
            months[key] = { month: label, invoiced: 0, collected: 0 };
        }
        invoices.forEach(inv => {
            const key = inv.date.slice(0, 7);
            if (months[key]) {
                months[key].invoiced += inv.grandTotal;
                months[key].collected += inv.amountPaid;
            }
        });
        return Object.values(months);
    }, [invoices]);

    // ── Status + search filter
    const filtered = useMemo(() => {
        return dateFiltered.filter(inv => {
            const effective = getEffectiveStatus(inv);
            if (statusTab !== "ALL" && effective !== statusTab) return false;
            if (search) {
                const s = search.toLowerCase();
                const clientName = (inv.client?.companyName || inv.client?.person?.name || "").toLowerCase();
                return inv.invoiceNumber.toLowerCase().includes(s) || clientName.includes(s);
            }
            return true;
        });
    }, [dateFiltered, statusTab, search]);

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="space-y-6">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-text-primary">INVOICE COMMAND</h1>
                    <p className="text-xs font-bold tracking-widest text-text-tertiary mt-1 uppercase">Sales Operations • Receivables</p>
                </div>
                <button
                    onClick={() => router.push("/invoices/new")}
                    className="flex items-center gap-2 bg-brand-primary text-white px-5 py-2.5 rounded-xl text-sm font-black tracking-widest uppercase hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                >
                    <Plus className="w-4 h-4" /> Create Invoice
                </button>
            </div>

            {/* ── Date Range Presets ──────────────────────────────────────── */}
            <div className="flex items-center gap-3 flex-wrap">
                <div className="flex bg-surface rounded-xl border border-border-base p-1.5 gap-1 overflow-x-auto hide-scroll-indicator">
                    {DATE_PRESETS.map(p => (
                        <button key={p.value}
                            onClick={() => { setDatePreset(p.value); setShowCustom(p.value === "CUSTOM"); }}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${datePreset === p.value ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface-highlight hover:text-text-primary"
                                }`}
                        >
                            {p.label}
                        </button>
                    ))}
                </div>
                {showCustom && (
                    <div className="flex items-center gap-2">
                        <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
                            className="px-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary transition-colors" />
                        <span className="text-text-tertiary text-xs font-bold tracking-widest">TO</span>
                        <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
                            className="px-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary transition-colors" />
                    </div>
                )}
            </div>

            {/* ── Metric Cards ───────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "TOTAL INVOICED", value: fmt(metrics.totalInvoiced), icon: FileText, color: "text-text-primary" },
                    { label: "COLLECTED", value: fmt(metrics.collected), icon: TrendingUp, color: "text-emerald-500" },
                    { label: "OUTSTANDING", value: fmt(metrics.outstanding), icon: IndianRupee, color: "text-amber-500" },
                    { label: "OVERDUE", value: `${metrics.overdueCount} inv`, icon: AlertTriangle, color: "text-rose-500" },
                ].map((m, i) => (
                    <div key={i} className={`bg-surface rounded-2xl border border-border-base p-5 shadow-sm ${i === 2 ? 'bg-amber-500/5' : i === 3 ? 'bg-rose-500/5' : ''}`}>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase">{m.label}</span>
                            <m.icon className={`w-4 h-4 ${m.color} opacity-60`} />
                        </div>
                        <div className={`text-2xl font-black ${m.color} tracking-tight`}>{m.value}</div>
                    </div>
                ))}
            </div>

            {/* ── Chart ──────────────────────────────────────────────────── */}
            <div className="bg-surface rounded-2xl border border-border-base p-6 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <p className="text-xs font-bold tracking-widest text-text-tertiary uppercase">Invoiced vs Collected</p>
                        <p className="text-[10px] text-text-tertiary font-medium mt-1 uppercase tracking-widest">Last 12 months</p>
                    </div>
                    <div className="flex items-center gap-5 text-xs text-text-tertiary font-bold tracking-widest uppercase">
                        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-brand-primary shadow-inner inline-block" />Invoiced</span>
                        <span className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-emerald-500 shadow-inner inline-block" />Collected</span>
                    </div>
                </div>
                <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                            <defs>
                                <linearGradient id="gInvoiced" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="gCollected" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" strokeOpacity={0.5} />
                            <XAxis dataKey="month" tick={{ fill: "#9CA3AF", fontSize: 10 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fill: "#9CA3AF", fontSize: 10 }} axisLine={false} tickLine={false}
                                tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} width={45} />
                            <Tooltip content={<ChartTooltip />} />
                            <Area type="monotone" dataKey="invoiced" name="Invoiced" stroke="#3B82F6" strokeWidth={2} fill="url(#gInvoiced)" dot={false} />
                            <Area type="monotone" dataKey="collected" name="Collected" stroke="#10B981" strokeWidth={2} fill="url(#gCollected)" dot={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* ── Filters ────────────────────────────────────────────────── */}
            <div className="flex items-center gap-3 flex-wrap">
                {/* Status Tabs */}
                <div className="flex bg-surface rounded-xl border border-border-base p-1.5 gap-1 overflow-x-auto hide-scroll-indicator">
                    {STATUS_TABS.map(s => (
                        <button key={s} onClick={() => setStatusTab(s)}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${statusTab === s ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface-highlight hover:text-text-primary"
                                }`}
                        >
                            {s === "ALL" ? "All" : s === "PARTIALLY_PAID" ? "Partial" : s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ")}
                        </button>
                    ))}
                </div>

                {/* Search */}
                <div className="relative flex-1 min-w-48">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search invoice # or client..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:bg-surface focus:outline-none focus:border-brand-primary transition-colors" />
                </div>

                <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface-highlight px-3 py-1.5 rounded-full border border-border-base">{filtered.length} invoice{filtered.length !== 1 ? "s" : ""}</span>
            </div>

            {/* ── Invoice Table ───────────────────────────────────────────── */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight border-b border-border-base">
                            {["Invoice #", "Date", "Client", "Amount", "Paid", "Balance", "Status", ""].map((h, i) => (
                                <th key={i} className={`text-[10px] font-black tracking-widest text-text-tertiary uppercase px-5 py-4 ${i >= 3 && i <= 5 ? "text-right" : "text-left"}`}>
                                    {h}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(inv => {
                            const effective = getEffectiveStatus(inv);
                            const clientName = inv.client?.companyName || inv.client?.person?.name || "—";
                            return (
                                <tr key={inv.id}
                                    onClick={() => router.push(`/invoices/${inv.id}`)}
                                    className="border-b border-border-base hover:bg-surface-hover cursor-pointer transition-colors group"
                                >
                                    <td className="px-5 py-4 text-brand-primary font-mono text-sm font-bold">{inv.invoiceNumber}</td>
                                    <td className="px-5 py-4 text-text-secondary text-sm font-medium">{fmtDate(inv.date)}</td>
                                    <td className="px-5 py-4">
                                        <span className="text-text-primary text-sm font-bold">{clientName}</span>
                                    </td>
                                    <td className="px-5 py-4 text-right text-text-primary font-mono font-black text-sm">{fmt(inv.grandTotal)}</td>
                                    <td className="px-5 py-4 text-right text-emerald-500 font-mono font-bold text-sm">
                                        {inv.amountPaid > 0 ? fmt(inv.amountPaid) : "—"}
                                    </td>
                                    <td className={`px-5 py-4 text-right font-mono font-black text-sm ${inv.balanceDue > 0 ? "text-amber-500" : "text-text-tertiary"}`}>
                                        {inv.balanceDue > 0 ? fmt(inv.balanceDue) : "—"}
                                    </td>
                                    <td className="px-5 py-4">
                                        <span className={`px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase ${STATUS_CLS[effective] || STATUS_CLS.UNPAID}`}>
                                            {effective.replace("_", " ")}
                                        </span>
                                    </td>
                                    <td className="px-5 py-4" onClick={e => e.stopPropagation()}>
                                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                                            {/* Record Payment shortcut */}
                                            {inv.status !== "PAID" && inv.status !== "CANCELLED" && inv.balanceDue > 0 && (
                                                <button
                                                    onClick={() => router.push(`/invoices/${inv.id}?pay=1`)}
                                                    className="p-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-colors"
                                                    title="Record payment"
                                                >
                                                    <IndianRupee className="w-4 h-4" />
                                                </button>
                                            )}
                                            {/* Quick PDF */}
                                            <button
                                                onClick={() => quickPDF(inv)}
                                                className="p-2 rounded-xl border border-border-base bg-surface-highlight text-text-tertiary hover:bg-surface-hover hover:text-text-primary transition-colors"
                                                title="Download PDF"
                                            >
                                                <Download className="w-4 h-4" />
                                            </button>
                                            {/* Delete */}
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleDelete(inv.id); }}
                                                disabled={deletingId === inv.id}
                                                className="p-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white transition-colors disabled:opacity-50"
                                                title="Delete Invoice"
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
                        <FileText className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p className="font-bold">
                            {search || statusTab !== "ALL"
                                ? "No invoices match your filters."
                                : "No invoices yet. Create your first one!"}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
