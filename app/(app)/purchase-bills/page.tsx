"use client";
import { toast } from "sonner";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { useFirm } from "@/contexts/FirmContext";
import {
    Plus, Search, ShoppingCart, Clock, AlertTriangle,
    CheckCircle2, IndianRupee, Trash2
} from "lucide-react";

const API = "http://localhost:3456/api";

interface PurchaseBill {
    id: number;
    billNumber: string;
    vendorBillNo?: string;
    date: string;
    dueDate?: string;
    status: string;
    grandTotal: number;
    amountPaid: number;
    balanceDue: number;
    client?: {
        id: number;
        companyName?: string;
        person?: { name: string };
    };
}

const STATUS_CLS: Record<string, string> = {
    PAID: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
    PARTIALLY_PAID: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
    UNPAID: "bg-surface-highlight text-text-secondary border border-border-base",
    OVERDUE: "bg-rose-500/10 text-rose-500 border border-rose-500/20",
    CANCELLED: "bg-surface-highlight text-text-tertiary border border-border-base",
};

function getEffective(b: PurchaseBill): string {
    if (b.status === "PAID" || b.status === "CANCELLED") return b.status;
    if (b.dueDate && new Date(b.dueDate) < new Date()) return "OVERDUE";
    return b.status;
}

const fmt = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const fmt2 = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const STATUS_TABS = ["ALL", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERDUE"] as const;

export default function PurchaseBillsPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [bills, setBills] = useState<PurchaseBill[]>([]);
    const [loading, setLoading] = useState(true);
    const [statusTab, setStatusTab] = useState("ALL");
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
            const res = await fetch(`${API}/purchase-bills?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setBills(Array.isArray(data) ? data : []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function handleDelete(id: number) {
        if (!confirm("Are you sure you want to delete this purchase bill? The stock numbers will be reversed.")) return;
        setDeletingId(id);
        try {
            const res = await fetch(`${API}/purchase-bills/${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error("Failed to delete");
            load();
        } catch (e) {
            console.error(e);
            toast.error("Could not delete purchase bill");
        } finally {
            setDeletingId(null);
        }
    }

    // ── Metrics (MTD)
    const metrics = useMemo(() => {
        const now = new Date();
        const m = now.getMonth(), y = now.getFullYear();
        let purchasesMtd = 0, pending = 0, payables = 0, paidMtd = 0;
        bills.forEach(b => {
            if (b.status === "CANCELLED") return;
            const bd = new Date(b.date);
            const isMtd = bd.getMonth() === m && bd.getFullYear() === y;
            if (isMtd) { purchasesMtd += b.grandTotal; paidMtd += b.amountPaid; }
            if (b.status === "UNPAID" || b.status === "PARTIALLY_PAID") pending++;
            payables += b.balanceDue;
        });
        return { purchasesMtd, pending, payables, paidMtd };
    }, [bills]);

    // ── Filtered list
    const filtered = useMemo(() => {
        return bills
            .filter(b => {
                const eff = getEffective(b);
                if (statusTab !== "ALL" && eff !== statusTab) return false;
                if (search) {
                    const s = search.toLowerCase();
                    const vendor = (b.client?.companyName || b.client?.person?.name || "").toLowerCase();
                    return b.billNumber.toLowerCase().includes(s)
                        || (b.vendorBillNo || "").toLowerCase().includes(s)
                        || vendor.includes(s);
                }
                return true;
            })
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [bills, statusTab, search]);

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="space-y-6">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-3xl font-black tracking-tight text-text-primary">PROCUREMENT HUB</h1>
                    <p className="text-xs font-bold tracking-widest text-text-tertiary mt-1.5">PURCHASE OPERATIONS • PAYABLES</p>
                </div>
                <button
                    onClick={() => router.push("/purchase-bills/new")}
                    className="flex items-center gap-2 bg-brand-primary text-white px-5 py-2.5 rounded-xl text-xs tracking-widest uppercase font-black hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                >
                    <Plus className="w-4 h-4" /> Create Purchase Bill
                </button>
            </div>

            {/* ── Metric Cards ───────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                {[
                    { label: "PURCHASES (MTD)", value: fmt(metrics.purchasesMtd), icon: ShoppingCart, color: "text-text-primary" },
                    { label: "PENDING BILLS", value: `${metrics.pending} bills`, icon: Clock, color: "text-brand-primary" },
                    { label: "PAYABLES", value: fmt(metrics.payables), icon: AlertTriangle, color: "text-amber-500" },
                    { label: "PAID (MTD)", value: fmt(metrics.paidMtd), icon: CheckCircle2, color: "text-emerald-500" },
                ].map((m, i) => (
                    <div key={i} className="bg-surface rounded-3xl border border-border-base p-6 shadow-sm hover:shadow-md transition-shadow group">
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-[10px] font-black tracking-widest text-text-tertiary uppercase">{m.label}</span>
                            <div className="w-8 h-8 rounded-xl bg-surface-highlight flex items-center justify-center group-hover:scale-110 transition-transform">
                                <m.icon className={`w-4 h-4 ${m.color} opacity-80`} />
                            </div>
                        </div>
                        <div className={`text-2xl sm:text-3xl font-black tracking-tighter ${m.color}`}>{m.value}</div>
                    </div>
                ))}
            </div>

            {/* ── Filter Bar ─────────────────────────────────────────────── */}
            <div className="flex items-center gap-4 flex-wrap bg-surface p-2 rounded-2xl border border-border-base shadow-sm">
                <div className="flex bg-surface-highlight rounded-xl p-1.5 gap-1 overflow-x-auto custom-scrollbar">
                    {STATUS_TABS.map(s => (
                        <button key={s} onClick={() => setStatusTab(s)}
                            className={`px-4 py-2 rounded-lg text-xs font-black tracking-widest uppercase transition-all whitespace-nowrap ${statusTab === s
                                ? "bg-surface border border-border-base text-text-primary shadow-sm"
                                : "text-text-secondary hover:text-text-primary hover:bg-surface-highlight/50"
                                }`}
                        >
                            {s === "ALL" ? "All" : s === "PARTIALLY_PAID" ? "Partial" : s.replace("_", " ")}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search bill # or vendor..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm font-medium placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary transition-colors" />
                </div>
                <span className="text-xs font-bold tracking-widest text-text-tertiary uppercase pr-2 whitespace-nowrap">{filtered.length} bill{filtered.length !== 1 ? "s" : ""}</span>
            </div>

            {/* ── Table ──────────────────────────────────────────────────── */}
            <div className="bg-surface rounded-3xl border border-border-base overflow-hidden shadow-sm">
                <div className="overflow-x-auto custom-scrollbar">
                    <table className="w-full min-w-[800px]">
                        <thead>
                            <tr className="bg-surface-highlight border-b border-border-base">
                                {["Bill #", "Vendor Bill #", "Date", "Vendor", "Amount", "Balance", "Status", ""].map((h, i) => (
                                    <th key={i} className={`text-[10px] font-black tracking-widest text-text-tertiary uppercase px-5 py-4 ${i === 4 || i === 5 ? "text-right" : "text-left"
                                        }`}>{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(b => {
                                const eff = getEffective(b);
                                const vendor = b.client?.companyName || b.client?.person?.name || "—";
                                return (
                                    <tr key={b.id}
                                        onClick={() => router.push(`/purchase-bills/${b.id}`)}
                                        className="border-b border-border-base last:border-0 hover:bg-surface-hover/50 cursor-pointer transition-colors group"
                                    >
                                        <td className="px-5 py-4 text-brand-primary font-mono text-sm font-bold tracking-tight">{b.billNumber}</td>
                                        <td className="px-5 py-4 text-text-secondary font-mono text-xs font-medium">{b.vendorBillNo || "—"}</td>
                                        <td className="px-5 py-4 text-text-secondary font-medium text-sm">{fmtDate(b.date)}</td>
                                        <td className="px-5 py-4 text-text-primary font-bold text-sm tracking-tight">{vendor}</td>
                                        <td className="px-5 py-4 text-right text-text-primary font-mono font-bold text-sm">
                                            {fmt2(b.grandTotal)}
                                        </td>
                                        <td className={`px-5 py-4 text-right font-mono text-sm font-bold ${b.balanceDue > 0 ? "text-amber-500" : "text-text-tertiary"}`}>
                                            {b.balanceDue > 0 ? fmt2(b.balanceDue) : "—"}
                                        </td>
                                        <td className="px-5 py-4">
                                            <span className={`px-2.5 py-1 rounded-md text-[10px] font-black tracking-widest uppercase ${STATUS_CLS[eff] || STATUS_CLS.UNPAID}`}>
                                                {eff.replace("_", " ")}
                                            </span>
                                        </td>
                                        <td className="px-5 py-4" onClick={e => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                {b.status !== "PAID" && b.status !== "CANCELLED" && b.balanceDue > 0 && (
                                                    <button
                                                        onClick={() => router.push(`/purchase-bills/${b.id}?pay=1`)}
                                                        className="p-2 hover:bg-brand-primary/10 rounded-xl transition-colors text-brand-primary border border-transparent hover:border-brand-primary/20"
                                                        title="Record payment"
                                                    >
                                                        <IndianRupee className="w-4 h-4" />
                                                    </button>
                                                )}
                                                {/* Delete */}
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDelete(b.id); }}
                                                    disabled={deletingId === b.id}
                                                    className="p-2 hover:bg-rose-500/10 rounded-xl transition-colors text-rose-500 border border-transparent hover:border-rose-500/20 disabled:opacity-50"
                                                    title="Delete Purchase Bill"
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
                </div>

                {filtered.length === 0 && (
                    <div className="text-center py-20 px-4">
                        <div className="w-16 h-16 rounded-full bg-surface-highlight border border-border-base flex items-center justify-center mx-auto mb-4">
                            <ShoppingCart className="w-8 h-8 text-text-tertiary opacity-50" />
                        </div>
                        <p className="text-sm font-bold text-text-secondary">{search || statusTab !== "ALL" ? "No bills match your filters." : "No purchase bills yet."}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
