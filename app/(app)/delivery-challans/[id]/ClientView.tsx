"use client";

import { useState, useEffect, use } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/hooks/useSafeRouter";;
import { ArrowLeft, Truck, Clock, PackageCheck, FileText, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";

const API = "http://localhost:3456/api";

interface ChallanItem { id: number; description: string; quantity: number; unit?: string; sortOrder: number; }

interface Challan {
    id: number;
    challanNumber: string;
    date: string;
    status: string;
    vehicleNo?: string;
    transporterName?: string;
    convertedToInvoiceId?: number;
    notes?: string;
    client?: {
        id: number; companyName?: string; gstin?: string;
        email?: string; phone?: string; address?: string; city?: string; state?: string;
        person?: { name: string };
    };
    items: ChallanItem[];
}

const STATUS_META: Record<string, { label: string; cls: string; icon: any }> = {
    PENDING: { label: "Pending", cls: "bg-gray-600/30 text-gray-400 border border-gray-600/30", icon: Clock },
    DELIVERED: { label: "Delivered", cls: "bg-blue-500/20 text-blue-400 border border-blue-500/30", icon: PackageCheck },
    INVOICED: { label: "Invoiced", cls: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", icon: FileText },
};

const NEXT_STATUS: Record<string, string[]> = {
    PENDING: ["DELIVERED"],
    DELIVERED: [],
    INVOICED: [],
};

const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function clientName(c: Challan) {
    return c.client?.companyName || c.client?.person?.name || "—";
}

export default function ChallanDetailView({ id }: { id: string }) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [challan, setChallan] = useState<Challan | null>(null);
    const [loading, setLoading] = useState(true);
    const [converting, setConverting] = useState(false);
    const [markingStatus, setMarkingStatus] = useState(false);
    const [showConvert, setShowConvert] = useState(searchParams.get("convert") === "1");
    const [convDate, setConvDate] = useState(new Date().toISOString().split("T")[0]);
    const [convDueDate, setConvDueDate] = useState("");
    const [placeOfSupply, setPlaceOfSupply] = useState("Maharashtra");

    useEffect(() => { load(); }, [id]);

    async function load() {
        try {
            setLoading(true);
            const res = await fetch(`${API}/delivery-challans/${id}`);
            if (!res.ok) throw new Error("Not found");
            setChallan(await res.json());
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function markStatus(status: string) {
        if (!challan) return;
        setMarkingStatus(true);
        try {
            await fetch(`${API}/delivery-challans/${challan.id}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            await load();
        } finally { setMarkingStatus(false); }
    }

    async function convertToInvoice() {
        if (!challan) return;
        setConverting(true);
        try {
            const res = await fetch(`${API}/delivery-challans/${challan.id}/convert`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ date: convDate, dueDate: convDueDate || undefined, placeOfSupply }),
            });
            if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Failed"); }
            const { invoice } = await res.json();
            router.push(`/invoices/${invoice.id}`);
        } catch (err: any) { toast.error(err.message); setConverting(false); }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-teal-600/30 border-t-teal-600 rounded-full animate-spin" />
        </div>
    );
    if (!challan) return (
        <div className="text-center py-16 text-text-tertiary font-bold">
            Challan not found. <button onClick={() => router.push("/delivery-challans")} className="text-teal-500 hover:underline">Go back</button>
        </div>
    );

    const meta = STATUS_META[challan.status] || STATUS_META.PENDING;
    const StatusIcon = meta.icon;
    const nextStatuses = NEXT_STATUS[challan.status] || [];

    return (
        <div className="space-y-6 pb-12">

            {/* ── Header */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.push("/delivery-challans")}
                        className="p-2.5 rounded-xl bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary hover:text-text-primary transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-black text-text-primary tracking-tight font-mono">{challan.challanNumber}</h1>
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${meta.cls}`}>
                                <StatusIcon className="w-3.5 h-3.5" />
                                {meta.label}
                            </span>
                        </div>
                        <p className="text-xs text-text-tertiary mt-1.5 font-medium">{fmtDate(challan.date)}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {/* Status transitions */}
                    {nextStatuses.map(s => (
                        <button key={s} disabled={markingStatus} onClick={() => markStatus(s)}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition disabled:opacity-50 border hover:opacity-80 ${STATUS_META[s]?.cls}`}>
                            {markingStatus && <Loader2 className="w-3 h-3 animate-spin" />}
                            Mark as {STATUS_META[s]?.label}
                        </button>
                    ))}

                    {/* Convert to invoice (only when DELIVERED) */}
                    {challan.status === "DELIVERED" && !challan.convertedToInvoiceId && (
                        <button onClick={() => setShowConvert(true)}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-black uppercase tracking-widest hover:bg-teal-700 transition-colors shadow-sm">
                            <RefreshCw className="w-4 h-4" /> Convert to Invoice
                        </button>
                    )}

                    {/* View invoice */}
                    {challan.convertedToInvoiceId && (
                        <button onClick={() => router.push(`/invoices/${challan.convertedToInvoiceId}`)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface border border-border-base text-text-primary text-sm font-bold hover:bg-surface-hover transition-colors">
                            <FileText className="w-4 h-4" /> View Invoice
                        </button>
                    )}
                </div>
            </div>

            {/* ── Convert Modal */}
            {showConvert && challan.status === "DELIVERED" && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setShowConvert(false)}>
                    <div className="bg-surface rounded-2xl border border-border-base p-6 w-full max-w-md space-y-5 animate-in zoom-in-95 duration-200 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 rounded-full bg-teal-500/20 flex items-center justify-center">
                                <RefreshCw className="w-5 h-5 text-teal-500" />
                            </div>
                            <h2 className="text-xl font-black text-text-primary tracking-tight">Convert to Invoice</h2>
                        </div>
                        <p className="text-sm text-text-secondary">
                            Creates a new invoice from <span className="text-text-primary font-bold">{challan.challanNumber}</span> for{" "}
                            <span className="text-text-primary font-bold">{clientName(challan)}</span>. You can update pricing on the invoice.
                        </p>
                        <div className="bg-teal-500/10 border border-teal-500/20 rounded-xl p-4 text-sm text-teal-500">
                            <span className="font-bold">{challan.items.length} item{challan.items.length !== 1 ? "s" : ""}</span> will be copied with Rs. 0 pricing — fill in rates on the invoice.
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Invoice Date</label>
                                <input type="date" value={convDate} onChange={e => setConvDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-teal-500 transition-colors" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Due Date</label>
                                <input type="date" value={convDueDate} onChange={e => setConvDueDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-teal-500 transition-colors" />
                            </div>
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Place of Supply</label>
                            <input type="text" value={placeOfSupply} onChange={e => setPlaceOfSupply(e.target.value)}
                                className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-teal-500 transition-colors" />
                        </div>
                        <div className="flex gap-3 pt-4">
                            <button onClick={() => setShowConvert(false)}
                                className="flex-1 py-3 rounded-xl border border-border-base text-text-secondary text-sm font-bold hover:bg-surface-hover transition-colors">Cancel</button>
                            <button onClick={convertToInvoice} disabled={converting}
                                className="flex-[2] flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-600 text-white text-xs uppercase tracking-widest font-black hover:bg-teal-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(13,148,136,0.3)]">
                                {converting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                                Create Invoice
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Info Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>Client</p>
                    <p className="text-text-primary font-black text-lg">{clientName(challan)}</p>
                    {challan.client?.gstin && <p className="text-xs text-text-secondary font-mono mt-1 font-medium">GSTIN: {challan.client.gstin}</p>}
                    {challan.client?.email && <p className="text-xs text-text-secondary mt-1">{challan.client.email}</p>}
                    {challan.client?.phone && <p className="text-xs text-text-secondary">{challan.client.phone}</p>}
                    {(challan.client?.address || challan.client?.city) && (
                        <p className="text-xs text-text-tertiary mt-2 font-medium">
                            {[challan.client?.address, challan.client?.city, challan.client?.state].filter(Boolean).join(", ")}
                        </p>
                    )}
                </div>
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>Dispatch Details</p>
                    <div className="space-y-3 text-sm font-medium">
                        <div className="flex justify-between"><span className="text-text-secondary">Challan No</span><span className="text-text-primary font-mono font-bold tracking-tight">{challan.challanNumber}</span></div>
                        <div className="flex justify-between"><span className="text-text-secondary">Date</span><span className="text-text-primary">{fmtDate(challan.date)}</span></div>
                        {challan.vehicleNo && <div className="flex justify-between"><span className="text-text-secondary">Vehicle No.</span><span className="text-text-primary font-mono uppercase">{challan.vehicleNo}</span></div>}
                        {challan.transporterName && <div className="flex justify-between"><span className="text-text-secondary">Transporter</span><span className="text-text-primary">{challan.transporterName}</span></div>}
                    </div>
                </div>
            </div>

            {/* ── Items */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                    <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>Items Dispatched</h2>
                </div>
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                            <th className="text-left px-5 py-4 w-16">#</th>
                            <th className="text-left px-5 py-4">Description</th>
                            <th className="text-right px-5 py-4 w-32">Quantity</th>
                            <th className="text-left px-5 py-4 w-32">Unit</th>
                        </tr>
                    </thead>
                    <tbody>
                        {challan.items.map((item, i) => (
                            <tr key={item.id} className="border-b border-border-base last:border-0 hover:bg-surface-hover transition-colors">
                                <td className="px-5 py-4 text-text-tertiary font-bold text-xs">{i + 1}</td>
                                <td className="px-5 py-4 text-text-primary font-bold">{item.description}</td>
                                <td className="px-5 py-4 text-right text-text-primary font-mono">{item.quantity}</td>
                                <td className="px-5 py-4 text-text-secondary text-xs font-medium uppercase">{item.unit || "—"}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="p-4 border-t border-border-base bg-surface-highlight text-xs text-text-tertiary font-bold uppercase tracking-widest">
                    {challan.items.length} item{challan.items.length !== 1 ? "s" : ""} dispatched
                </div>
            </div>

            {/* ── Notes */}
            {challan.notes && (
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>Notes</p>
                    <p className="text-sm text-text-secondary font-medium whitespace-pre-line leading-relaxed">{challan.notes}</p>
                </div>
            )}
        </div>
    );
}
