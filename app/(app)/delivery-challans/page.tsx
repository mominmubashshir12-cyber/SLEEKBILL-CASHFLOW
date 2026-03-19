"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { useFirm } from "@/contexts/FirmContext";
import { Plus, Search, Truck, Clock, PackageCheck, FileText, Send } from "lucide-react";

const API = "http://localhost:3456/api";

interface Challan {
    id: number;
    challanNumber: string;
    date: string;
    status: string;
    vehicleNo?: string;
    transporterName?: string;
    convertedToInvoiceId?: number;
    notes?: string;
    client?: { id: number; companyName?: string; person?: { name: string } };
    clientCompanyName?: string;
    clientPersonName?: string;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
    PENDING: { label: "Pending", cls: "bg-surface-highlight text-text-secondary border border-border-base" },
    DELIVERED: { label: "Delivered", cls: "bg-blue-500/10 text-blue-500 border border-blue-500/20" },
    INVOICED: { label: "Invoiced", cls: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20" },
};

const STATUS_TABS = ["ALL", "PENDING", "DELIVERED", "INVOICED"] as const;

const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function clientName(c: Challan) {
    return c.client?.companyName || c.client?.person?.name
        || c.clientCompanyName || c.clientPersonName || "—";
}

export default function DeliveryChallansPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [challans, setChallans] = useState<Challan[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState("ALL");
    const [search, setSearch] = useState("");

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
            const res = await fetch(`${API}/delivery-challans?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setChallans(Array.isArray(data) ? data : []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    const metrics = useMemo(() => {
        let pending = 0, delivered = 0, invoiced = 0;
        challans.forEach(c => {
            if (c.status === "PENDING") pending++;
            if (c.status === "DELIVERED") delivered++;
            if (c.status === "INVOICED") invoiced++;
        });
        return { total: challans.length, pending, delivered, invoiced };
    }, [challans]);

    const filtered = useMemo(() =>
        challans.filter(c => {
            if (tab !== "ALL" && c.status !== tab) return false;
            if (search) {
                const s = search.toLowerCase();
                return c.challanNumber.toLowerCase().includes(s) || clientName(c).toLowerCase().includes(s)
                    || (c.vehicleNo || "").toLowerCase().includes(s);
            }
            return true;
        })
        , [challans, tab, search]);

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-teal-600/30 border-t-teal-600 rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="space-y-6">

            {/* ── Header */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-text-primary">DISPATCH LOG</h1>
                    <p className="text-xs tracking-widest font-bold text-text-tertiary mt-1 uppercase">DELIVERY OPERATIONS</p>
                </div>
                <button onClick={() => router.push("/delivery-challans/new")}
                    className="flex items-center gap-2 bg-teal-600 text-white px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-widest hover:bg-teal-700 transition shadow-[0_8px_20px_rgba(13,148,136,0.3)]">
                    <Plus className="w-4 h-4" /> New Challan
                </button>
            </div>

            {/* ── Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: "TOTAL CHALLANS", value: metrics.total, icon: Truck, color: "text-text-primary" },
                    { label: "PENDING", value: metrics.pending, icon: Clock, color: "text-text-tertiary" },
                    { label: "DELIVERED", value: metrics.delivered, icon: PackageCheck, color: "text-blue-500" },
                    { label: "INVOICED", value: metrics.invoiced, icon: FileText, color: "text-emerald-500" },
                ].map((m, i) => (
                    <div key={i} className="bg-surface rounded-2xl border border-border-base p-5">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase">{m.label}</span>
                            <m.icon className={`w-4 h-4 ${m.color} opacity-60`} />
                        </div>
                        <div className={`text-3xl font-black tracking-tight ${m.color}`}>{m.value}</div>
                    </div>
                ))}
            </div>

            {/* ── Filters */}
            <div className="flex items-center gap-3 flex-wrap">
                <div className="flex bg-surface rounded-xl border border-border-base p-1.5 gap-1 overflow-x-auto hide-scroll-indicator">
                    {STATUS_TABS.map(s => (
                        <button key={s} onClick={() => setTab(s)}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${tab === s ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface-highlight hover:text-text-primary"
                                }`}>
                            {s === "ALL" ? "All" : STATUS_META[s]?.label}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 min-w-48">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search challan # or client..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:bg-surface focus:outline-none focus:border-teal-500 transition-colors" />
                </div>
                <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface-highlight px-3 py-1.5 rounded-full border border-border-base">{filtered.length} challan{filtered.length !== 1 ? "s" : ""}</span>
            </div>

            {/* ── Table */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight border-b border-border-base">
                            {["Challan #", "Date", "Client", "Vehicle No.", "Transporter", "Status", ""].map((h, i) => (
                                <th key={i} className={`text-[10px] font-black tracking-widest text-text-tertiary uppercase px-5 py-4 ${i === 6 ? "text-right" : "text-left"}`}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(c => {
                            const meta = STATUS_META[c.status] || STATUS_META.PENDING;
                            return (
                                <tr key={c.id} onClick={() => router.push(`/delivery-challans/${c.id}`)}
                                    className="border-b border-border-base hover:bg-surface-hover cursor-pointer transition-colors group">
                                    <td className="px-5 py-4 text-teal-500 font-mono text-sm font-bold">{c.challanNumber}</td>
                                    <td className="px-5 py-4 text-text-secondary text-sm font-bold">{fmtDate(c.date)}</td>
                                    <td className="px-5 py-4 text-text-primary font-bold text-sm">{clientName(c)}</td>
                                    <td className="px-5 py-4 text-text-tertiary text-sm font-mono">{c.vehicleNo || "—"}</td>
                                    <td className="px-5 py-4 text-text-secondary text-sm font-medium">{c.transporterName || "—"}</td>
                                    <td className="px-5 py-4">
                                        <div className="flex items-center gap-1.5">
                                            <span className={`px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase ${meta.cls}`}>{meta.label}</span>
                                            {c.convertedToInvoiceId && (
                                                <button onClick={e => { e.stopPropagation(); router.push(`/invoices/${c.convertedToInvoiceId}`); }}
                                                    className="p-1 hover:bg-surface-highlight rounded transition-colors" title="View Invoice">
                                                    <FileText className="w-4 h-4 text-text-tertiary" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-5 py-4 text-right" onClick={e => e.stopPropagation()}>
                                        <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {c.status === "DELIVERED" && !c.convertedToInvoiceId && (
                                                <button onClick={() => router.push(`/delivery-challans/${c.id}?convert=1`)}
                                                    className="px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest bg-teal-500/10 text-teal-500 border border-teal-500/20 hover:bg-teal-500 hover:text-white transition-colors">
                                                    → Invoice
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {filtered.length === 0 && (
                    <div className="text-center py-20 text-text-tertiary">
                        <Truck className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p className="font-bold">{search || tab !== "ALL" ? "No challans match your filters." : "No delivery challans yet."}</p>
                    </div>
                )}
            </div>
        </div>
    );
}
