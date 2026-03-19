"use client";
import { toast } from "sonner";

import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "@/hooks/useSafeRouter";
import { FilePlus, Plus, Search, X, Loader2, CheckCircle2, Clock, ChevronDown } from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

interface DebitNote {
    id: number;
    debitNoteNumber: string;
    date: string;
    totalAmount: number;
    status: string;
    reason?: string;
    client?: { id: number; companyName?: string; person?: { name: string } };
    purchaseBill?: { id: number; billNumber: string } | null;
}
interface Client { id: number; companyName?: string; person?: { name: string }; type: string; }
interface PurchaseBill { id: number; billNumber: string; grandTotal: number; balanceDue: number; clientId?: number; }

const STATUS_META: Record<string, { label: string; cls: string }> = {
    ACTIVE: { label: "Active", cls: "bg-amber-500/10 text-amber-500 border border-amber-500/20" },
    USED: { label: "Used", cls: "bg-blue-500/10 text-blue-500 border border-blue-500/20" },
    CANCELLED: { label: "Cancelled", cls: "bg-surface-highlight text-text-tertiary border border-border-base" },
};

const STATUS_TABS = ["ALL", "ACTIVE", "USED", "CANCELLED"] as const;

const fmt2 = (n: number) => `Rs. ${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const vName = (n: DebitNote) => n.client?.companyName || n.client?.person?.name || "—";

function SearchableSelect<T extends { id: number }>({ items, value, onChange, placeholder, renderLabel, renderOption, disabled }: {
    items: T[]; value: number | ""; onChange: (id: number | "") => void;
    placeholder: string; renderLabel: (i: T) => string; renderOption: (i: T) => React.ReactNode; disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const filtered = items.filter(i => renderLabel(i).toLowerCase().includes(query.toLowerCase()));
    const selected = value ? items.find(i => i.id === value) : null;
    return (
        <div className="relative">
            <button type="button" disabled={disabled} onClick={() => !disabled && setOpen(!open)}
                className={`w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:outline-none focus:bg-surface focus:border-amber-500 transition-colors ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}>
                <span className={selected ? "text-text-primary font-medium" : "text-text-tertiary"}>{selected ? renderLabel(selected) : placeholder}</span>
                <ChevronDown className={`w-4 h-4 text-text-tertiary transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-surface border border-border-base rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="p-3 border-b border-border-base bg-surface-highlight">
                            <div className="relative">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                                <input autoFocus type="text" placeholder="Search..." value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-surface border border-border-base rounded-xl text-text-primary text-sm focus:outline-none focus:border-amber-500 transition-colors" />
                            </div>
                        </div>
                        <div className="max-h-60 overflow-y-auto custom-scrollbar">
                            <button type="button" onClick={() => { onChange(""); setOpen(false); setQuery(""); }}
                                className="w-full text-left px-4 py-3 text-sm text-text-tertiary font-bold hover:bg-surface-hover transition-colors">— None</button>
                            {filtered.map(item => (
                                <button key={item.id} type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-4 py-3 text-sm hover:bg-surface-hover transition-colors ${value === item.id ? "bg-amber-500/10 text-amber-500 font-bold" : "text-text-primary font-medium"}`}>
                                    {renderOption(item)}
                                </button>
                            ))}
                            {filtered.length === 0 && <div className="px-4 py-6 text-center text-text-tertiary text-sm font-bold">No results found</div>}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export default function DebitNotesPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [notes, setNotes] = useState<DebitNote[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [bills, setBills] = useState<PurchaseBill[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState("ALL");
    const [search, setSearch] = useState("");
    const [showModal, setShowModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [statusMenu, setStatusMenu] = useState<{ id: number; x: number; y: number; note: DebitNote } | null>(null);
    const [updatingId, setUpdatingId] = useState<number | null>(null);

    // Form
    const [nextNum, setNextNum] = useState("DN-0001");
    const [fDate, setFDate] = useState(new Date().toISOString().split("T")[0]);
    const [fClientId, setFClientId] = useState<number | "">("");
    const [fBillId, setFBillId] = useState<number | "">("");
    const [fReason, setFReason] = useState("");
    const [fAmount, setFAmount] = useState("");

    useEffect(() => {
        if (currentFirm) {
            loadAll();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [currentFirm, isFirmsLoading]);

    async function loadAll() {
        try {
            setLoading(true);
            const [nRes, cRes, bRes] = await Promise.all([
                fetch(`${API}/debit-notes?firmId=${currentFirm?.id}`),
                fetch(`${API}/clients?firmId=${currentFirm?.id}`),
                fetch(`${API}/purchase-bills?firmId=${currentFirm?.id}`),
            ]);
            const [nData, cData, bData] = await Promise.all([nRes.json(), cRes.json(), bRes.json()]);
            setNotes(Array.isArray(nData) ? nData : []);
            setClients(Array.isArray(cData) ? cData.filter((c: Client) => c.type === "VENDOR" || c.type === "BOTH") : []);
            setBills(Array.isArray(bData) ? bData : []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function openModal() {
        try {
            const res = await fetch(`${API}/debit-notes/next-number?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setNextNum(data.nextNumber || "DN-0001");
        } catch { setNextNum("DN-0001"); }
        setFDate(new Date().toISOString().split("T")[0]);
        setFClientId(""); setFBillId(""); setFReason(""); setFAmount("");
        setShowModal(true);
    }

    // Filter bills by selected client
    const clientBills = useMemo(() =>
        fClientId ? bills.filter(b => (b as any).clientId === fClientId || (b as any).client?.id === fClientId) : bills
        , [bills, fClientId]);

    async function updateStatus(id: number, status: string) {
        setUpdatingId(id);
        setStatusMenu(null);
        try {
            await fetch(`${API}/debit-notes/${id}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            await loadAll();
        } catch (e) { console.error(e); }
        finally { setUpdatingId(null); }
    }

    async function handleSave(e: React.FormEvent) {
        e.preventDefault();
        if (!fClientId) { toast.error("Select a vendor"); return; }
        if (!fAmount || isNaN(Number(fAmount))) { toast.error("Enter a valid amount"); return; }
        setSaving(true);
        try {
            const res = await fetch(`${API}/debit-notes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    debitNoteNumber: nextNum, date: fDate,
                    clientId: Number(fClientId),
                    purchaseBillId: fBillId ? Number(fBillId) : undefined,
                    reason: fReason || undefined,
                    totalAmount: Number(fAmount),
                    firmId: currentFirm?.id,
                }),
            });
            if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Failed"); }
            await loadAll();
            setShowModal(false);
        } catch (err: any) { toast.error(err.message); }
        finally { setSaving(false); }
    }

    const metrics = useMemo(() => {
        let active = 0, used = 0, total = 0;
        notes.forEach(n => {
            if (n.status === "ACTIVE") { active++; total += Number(n.totalAmount); }
            if (n.status === "USED") used++;
        });
        return { active, used, total };
    }, [notes]);

    const filtered = useMemo(() => notes.filter(n => {
        if (tab !== "ALL" && n.status !== tab) return false;
        if (search) { const s = search.toLowerCase(); return n.debitNoteNumber.toLowerCase().includes(s) || vName(n).toLowerCase().includes(s); }
        return true;
    }), [notes, tab, search]);

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-amber-600/30 border-t-amber-600 rounded-full animate-spin" />
        </div>
    );

    const inp = "w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:bg-surface focus:outline-none focus:border-amber-500 transition-colors";

    return (
        <div className="space-y-6">

            {/* ── Header */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-text-primary">DEBIT NOTES</h1>
                    <p className="text-xs tracking-widest font-bold text-text-tertiary mt-1 uppercase">VENDOR ADJUSTMENTS</p>
                </div>
                <button onClick={openModal}
                    className="flex items-center gap-2 bg-amber-600 text-white px-5 py-2.5 rounded-xl text-sm font-black uppercase tracking-widest hover:bg-amber-700 transition shadow-[0_8px_20px_rgba(217,119,6,0.3)]">
                    <Plus className="w-4 h-4" /> Create Debit Note
                </button>
            </div>

            {/* ── Metric Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {[
                    { label: "ACTIVE VALUE", value: fmt2(metrics.total), icon: FilePlus, color: "text-text-primary" },
                    { label: "ACTIVE NOTES", value: `${metrics.active}`, icon: CheckCircle2, color: "text-amber-500" },
                    { label: "USED", value: `${metrics.used}`, icon: Clock, color: "text-blue-500" },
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
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${tab === s ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface-highlight hover:text-text-primary"}`}>
                            {s === "ALL" ? "All" : STATUS_META[s]?.label}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1 min-w-48">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search DN # or vendor..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:bg-surface focus:outline-none focus:border-amber-500 transition-colors" />
                </div>
                <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface-highlight px-3 py-1.5 rounded-full border border-border-base">{filtered.length} note{filtered.length !== 1 ? "s" : ""}</span>
            </div>

            {/* ── Table */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight border-b border-border-base">
                            {["DN #", "Date", "Vendor", "Bill #", "Reason", "Amount", "Status"].map((h, i) => (
                                <th key={i} className={`text-[10px] font-black tracking-widest text-text-tertiary uppercase px-5 py-4 ${i === 5 ? "text-right" : "text-left"}`}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(n => {
                            const meta = STATUS_META[n.status] || STATUS_META.ACTIVE;
                            return (
                                <tr key={n.id} className="border-b border-border-base hover:bg-surface-hover transition-colors">
                                    <td className="px-5 py-4 text-amber-500 font-mono text-sm font-bold">{n.debitNoteNumber}</td>
                                    <td className="px-5 py-4 text-text-secondary text-sm font-bold">{fmtDate(n.date)}</td>
                                    <td className="px-5 py-4 text-text-primary font-bold text-sm">{vName(n)}</td>
                                    <td className="px-5 py-4">
                                        {n.purchaseBill ? (
                                            <button onClick={() => router.push(`/purchase-bills/${n.purchaseBill!.id}`)}
                                                className="text-brand-primary text-xs font-mono font-bold hover:underline">{n.purchaseBill.billNumber}</button>
                                        ) : <span className="text-text-tertiary text-xs opacity-50">—</span>}
                                    </td>
                                    <td className="px-5 py-4 text-text-secondary text-sm font-medium max-w-[200px] truncate">{n.reason || "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-primary font-mono text-base font-bold">{fmt2(n.totalAmount)}</td>
                                    <td className="px-5 py-4">
                                        {updatingId === n.id ? (
                                            <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
                                        ) : (
                                            <button
                                                onClick={e => {
                                                    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                                                    setStatusMenu(statusMenu?.id === n.id ? null : { id: n.id, x: rect.right, y: rect.bottom + 4, note: n });
                                                }}
                                                className={`px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase cursor-pointer hover:opacity-80 transition-opacity ${meta.cls}`}>
                                                {meta.label} ▾
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {filtered.length === 0 && (
                    <div className="text-center py-20 text-text-tertiary">
                        <FilePlus className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p className="font-bold">{search || tab !== "ALL" ? "No notes match your filters." : "No debit notes yet."}</p>
                    </div>
                )}
            </div>

            {/* ── Status Dropdown Portal */}
            {statusMenu && typeof document !== "undefined" && createPortal(
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setStatusMenu(null)} />
                    <div className="fixed z-50 bg-surface border border-border-base rounded-xl shadow-2xl overflow-hidden min-w-[130px] animate-in fade-in duration-150"
                        style={{ top: statusMenu.y, left: statusMenu.x, transform: "translateX(-100%)" }}>
                        {(["ACTIVE", "USED", "CANCELLED"] as const).filter(s => s !== statusMenu.note.status).map(s => (
                            <button key={s} onClick={() => updateStatus(statusMenu.id, s)}
                                className={`w-full text-left px-4 py-2.5 text-xs font-black tracking-widest uppercase hover:bg-surface-hover transition-colors ${STATUS_META[s].cls}`}>
                                {STATUS_META[s].label}
                            </button>
                        ))}
                    </div>
                </>,
                document.body
            )}

            {/* ── Create Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in" onClick={() => setShowModal(false)}>
                    <div className="bg-surface rounded-[2rem] border border-border-base w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-6 border-b border-border-base">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-amber-500/10 rounded-xl">
                                    <FilePlus className="w-5 h-5 text-amber-500" />
                                </div>
                                <h2 className="text-xl font-black text-text-primary tracking-tight">New Debit Note</h2>
                            </div>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-surface-highlight text-text-tertiary hover:text-text-primary rounded-full transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSave} className="p-6 space-y-5">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1">DN Number</label>
                                    <input value={nextNum} onChange={e => setNextNum(e.target.value)} required className={`${inp} font-mono`} />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1">Date</label>
                                    <input type="date" value={fDate} onChange={e => setFDate(e.target.value)} required className={`${inp} font-mono`} />
                                </div>
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1">Vendor *</label>
                                <SearchableSelect items={clients} value={fClientId} onChange={v => { setFClientId(v); setFBillId(""); }}
                                    placeholder="Select vendor..."
                                    renderLabel={c => c.companyName || c.person?.name || `#${c.id}`}
                                    renderOption={c => <span className="font-bold">{c.companyName || c.person?.name}</span>} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1">Link to Purchase Bill <span className="text-text-tertiary/70 normal-case font-medium ml-1">(optional)</span></label>
                                <SearchableSelect items={clientBills} value={fBillId} onChange={setFBillId}
                                    disabled={!fClientId}
                                    placeholder={fClientId ? "Select bill (optional)..." : "Select vendor first"}
                                    renderLabel={b => b.billNumber}
                                    renderOption={b => <div className="flex justify-between items-center w-full"><span className="font-mono font-bold text-text-primary">{b.billNumber}</span><span className="text-amber-500 font-mono text-xs font-bold">Due: Rs. {Number(b.balanceDue).toLocaleString("en-IN")}</span></div>} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1">Reason</label>
                                <input type="text" value={fReason} onChange={e => setFReason(e.target.value)}
                                    placeholder="e.g. Goods returned, Short supply..." className={inp} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold tracking-widest text-amber-500 uppercase mb-1.5 pl-1">Amount (Rs. ) *</label>
                                <input type="number" min="0.01" step="any" required value={fAmount}
                                    onChange={e => setFAmount(e.target.value)} placeholder="0.00" className="w-full px-4 py-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-500 text-2xl font-mono font-black focus:outline-none focus:border-amber-500 focus:bg-amber-500/20 transition-colors text-right" />
                            </div>
                            <div className="flex gap-3 pt-6 border-t border-border-base mt-2">
                                <button type="button" onClick={() => setShowModal(false)}
                                    className="flex-1 py-3 rounded-xl border border-border-base text-text-secondary text-xs font-bold uppercase tracking-widest hover:bg-surface-highlight transition-colors">Cancel</button>
                                <button type="submit" disabled={saving}
                                    className="flex-[2] flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-600 text-white text-xs font-black uppercase tracking-widest hover:bg-amber-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(217,119,6,0.3)]">
                                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <FilePlus className="w-4 h-4" />}
                                    Create Debit Note
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
