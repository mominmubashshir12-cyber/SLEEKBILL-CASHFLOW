"use client";

import { useState, useEffect } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { ArrowLeft, Plus, Trash2, Save, Loader2, Search, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

interface Client { id: number; companyName?: string; person?: { name: string }; type: string; }

interface LineItem { _key: number; description: string; quantity: number; unit: string; }

function SearchableSelect<T extends { id: number }>({ items, value, onChange, placeholder, renderLabel, renderOption }: {
    items: T[]; value: number | ""; onChange: (id: number | "") => void;
    placeholder: string; renderLabel: (i: T) => string; renderOption: (i: T) => React.ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const filtered = items.filter(i => renderLabel(i).toLowerCase().includes(query.toLowerCase()));
    const selected = value ? items.find(i => i.id === value) : null;
    return (
        <div className={`relative ${open ? "z-[60]" : ""}`}>
            <button type="button" onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:outline-none focus:bg-surface focus:border-teal-500 transition-colors">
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
                                    className="w-full pl-10 pr-4 py-2 bg-surface border border-border-base rounded-xl text-text-primary text-sm focus:outline-none focus:border-teal-500 transition-colors" />
                            </div>
                        </div>
                        <div className="max-h-60 overflow-y-auto custom-scrollbar">
                            {filtered.map(item => (
                                <button key={item.id} type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-4 py-3 text-sm hover:bg-surface-hover transition-colors ${value === item.id ? "bg-teal-500/10 text-teal-500 font-bold" : "text-text-primary font-medium"}`}>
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

const UNITS = ["Pcs", "Kg", "L", "m", "Box", "Set", "Bundle", "Nos"];

export default function NewDeliveryChallanPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [clientId, setClientId] = useState<number | "">("");
    const [challanNumber, setChallanNumber] = useState("DC-0001");
    const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
    const [vehicleNo, setVehicleNo] = useState("");
    const [transporterName, setTransporterName] = useState("");
    const [notes, setNotes] = useState("");

    const newItem = (): LineItem => ({ _key: Date.now() + Math.random(), description: "", quantity: 1, unit: "Pcs" });
    const [items, setItems] = useState<LineItem[]>([newItem()]);

    useEffect(() => {
        if (currentFirm) {
            loadDeps();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [currentFirm, isFirmsLoading]);

    async function loadDeps() {
        try {
            setLoading(true);
            const [cRes, nRes] = await Promise.all([
                fetch(`${API}/clients?firmId=${currentFirm?.id}`),
                fetch(`${API}/delivery-challans/next-number?firmId=${currentFirm?.id}`),
            ]);
            const [cData, nData] = await Promise.all([cRes.json(), nRes.json()]);
            setClients(Array.isArray(cData) ? cData.filter((c: Client) => c.type === "CUSTOMER" || c.type === "BOTH") : []);
            if (nData?.nextNumber) setChallanNumber(nData.nextNumber);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    function updateItem<K extends keyof LineItem>(idx: number, key: K, val: LineItem[K]) {
        setItems(prev => { const u = [...prev]; u[idx] = { ...u[idx], [key]: val }; return u; });
    }

    const inp = "w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:bg-surface focus:outline-none focus:border-teal-500 transition-colors";
    const lbl = "block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1";

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!clientId) { toast.error("Please select a client"); return; }
        if (!items.some(i => i.description.trim())) { toast.error("Please add at least one item"); return; }
        setSaving(true);
        try {
            const res = await fetch(`${API}/delivery-challans`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    challanNumber, date, clientId: Number(clientId),
                    vehicleNo: vehicleNo || undefined,
                    transporterName: transporterName || undefined,
                    notes: notes || undefined, firmId: currentFirm?.id,
                    items: items.filter(i => i.description.trim()).map(i => ({
                        description: i.description, quantity: Number(i.quantity), unit: i.unit || undefined,
                    })),
                }),
            });
            if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Failed"); }
            const data = await res.json();
            toast.success("Delivery Challan created successfully!");
            router.push(`/delivery-challans/`);
        } catch (err: any) { toast.error(err.message); }
        finally { setSaving(false); }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-teal-500/30 border-t-teal-500 rounded-full animate-spin" />
        </div>
    );

    return (
        <form onSubmit={handleSubmit} className="space-y-6 pb-16">
            {/* Header */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                    <button type="button" onClick={() => router.back()}
                        className="p-2.5 rounded-xl bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary hover:text-text-primary transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-text-primary">New Delivery Challan</h1>
                        <p className="text-xs tracking-widest font-bold text-text-tertiary mt-1 uppercase">Dispatch without pricing — convert to invoice later</p>
                    </div>
                </div>
                <button type="submit" disabled={saving}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-sm font-black uppercase tracking-widest hover:bg-teal-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(13,148,136,0.3)]">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Create Challan
                </button>
            </div>

            {/* Details Card */}
            <div className="bg-surface rounded-2xl border border-border-base p-6 space-y-5">
                <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
                    Challan Details
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className={lbl}>Client *</label>
                        <SearchableSelect items={clients} value={clientId} onChange={setClientId}
                            placeholder="Select client..."
                            renderLabel={c => c.companyName || c.person?.name || `Client #${c.id}`}
                            renderOption={c => <span className="font-bold">{c.companyName || c.person?.name}</span>} />
                    </div>
                    <div>
                        <label className={lbl}>Challan Number *</label>
                        <input required value={challanNumber} onChange={e => setChallanNumber(e.target.value)} className={`${inp} font-mono`} />
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className={lbl}>Date *</label>
                        <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={inp} />
                    </div>
                    <div>
                        <label className={lbl}>Vehicle Number</label>
                        <input type="text" value={vehicleNo} placeholder="e.g. MH 12 AB 1234" onChange={e => setVehicleNo(e.target.value)} className={`${inp} uppercase`} />
                    </div>
                    <div>
                        <label className={lbl}>Transporter Name</label>
                        <input type="text" value={transporterName} placeholder="Transport company" onChange={e => setTransporterName(e.target.value)} className={inp} />
                    </div>
                </div>
            </div>

            {/* Items */}
            <div className="bg-surface rounded-2xl border border-border-base shadow-sm">
                <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                    <div>
                        <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span>
                            Items
                        </h2>
                        <p className="text-[10px] text-text-tertiary mt-1 font-medium">No pricing required — description, qty and unit only</p>
                    </div>
                    <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface px-3 py-1.5 rounded-full border border-border-base">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                </div>

                <div className="divide-y divide-border-base">
                    {items.map((item, idx) => (
                        <div key={item._key} className="flex items-center gap-4 px-5 py-4 group hover:bg-surface-hover transition-colors">
                            <span className="text-text-tertiary font-bold text-xs w-5 text-center flex-shrink-0">{idx + 1}</span>
                            <input type="text" required placeholder={`Item description *`} value={item.description}
                                onChange={e => updateItem(idx, "description", e.target.value)}
                                className="flex-1 px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm placeholder:text-text-tertiary focus:outline-none focus:border-teal-500 transition-colors" />
                            <div className="flex items-center gap-3 flex-shrink-0">
                                <input type="number" min="0.01" step="any" value={item.quantity}
                                    onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                    className="w-32 px-3 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono font-bold focus:outline-none focus:border-teal-500 transition-colors" />
                                <select value={item.unit} onChange={e => updateItem(idx, "unit", e.target.value)}
                                    className="w-36 px-3 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm font-bold focus:outline-none focus:border-teal-500 transition-colors uppercase">
                                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                </select>
                            </div>
                            <button type="button" onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                                className="p-2 rounded-xl text-text-tertiary hover:text-red-500 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                    <div className="h-40 pointer-events-none" />
                </div>

                <div className="p-4 border-t border-border-base bg-surface-highlight flex justify-center">
                    <button type="button" onClick={() => setItems([...items, newItem()])}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-dashed border-border-base text-text-secondary text-xs font-bold uppercase tracking-widest hover:border-teal-500 hover:text-teal-500 transition-colors">
                        <Plus className="w-4 h-4" /> Add Item
                    </button>
                </div>
            </div>

            {/* Notes */}
            <div className="bg-surface rounded-2xl border border-border-base p-6">
                <label className={lbl}>Notes / Remarks</label>
                <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
                    placeholder="Any delivery instructions..." className={`${inp} resize-none`} />
            </div>

            {/* Footer CTA */}
            <div className="flex justify-end">
                <button type="submit" disabled={saving}
                    className="flex items-center gap-2 px-8 py-4 rounded-xl bg-teal-600 text-white font-black uppercase tracking-widest text-sm hover:bg-teal-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(13,148,136,0.3)]">
                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    Create Delivery Challan
                </button>
            </div>
        </form>
    );
}
