"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "@/hooks/useSafeRouter";
import { ArrowLeft, Plus, Trash2, Save, Loader2, Search, ChevronDown } from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";
import { toast } from "sonner";

const API = "http://localhost:3456/api";
const BUSINESS_STATE = "Maharashtra";
const INDIAN_STATES = [
    "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli", "Daman and Diu", "Delhi", "Goa",
    "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
    "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];
const GST_RATES = [0, 5, 12, 18, 28];

interface Client { id: number; companyName?: string; person?: { name: string }; gstin?: string; type: string; }
interface Product { id: number; name: string; sku?: string; hsnCode?: string; unit?: string; sellingPrice: number; gstRate: number; isActive: boolean; }

interface LineItem {
    _key: number;
    productId: number | "";
    description: string;
    sku: string;
    hsnCode: string;
    quantity: number;
    unit: string;
    rate: number;
    discountPercent: number;
    gstRate: number;
}

function SearchableSelect<T extends { id: number }>({ items, value, onChange, placeholder, renderLabel, renderOption, emptyText }: {
    items: T[]; value: number | ""; onChange: (id: number | "") => void;
    placeholder: string; renderLabel: (i: T) => string; renderOption: (i: T) => React.ReactNode; emptyText?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [dropPos, setDropPos] = useState<{ top: number; left: number; width: number } | null>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const filtered = items.filter(i => renderLabel(i).toLowerCase().includes(query.toLowerCase()));
    const selected = value ? items.find(i => i.id === value) : null;

    function handleToggle() {
        if (!open && triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            setDropPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
        }
        setOpen(v => !v);
    }

    return (
        <div className="relative">
            <button ref={triggerRef} type="button" onClick={handleToggle}
                className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:outline-none focus:bg-surface focus:border-violet-500 transition-colors">
                <span className={selected ? "text-text-primary font-medium" : "text-text-tertiary"}>{selected ? renderLabel(selected) : placeholder}</span>
                <ChevronDown className={`w-4 h-4 text-text-tertiary transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && dropPos && createPortal(
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div style={{ position: "fixed", top: dropPos.top, left: dropPos.left, width: dropPos.width, zIndex: 50 }}
                        className="bg-surface border border-border-base rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="p-3 border-b border-border-base bg-surface-highlight">
                            <div className="relative">
                                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                                <input autoFocus type="text" placeholder="Search..." value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-surface border border-border-base rounded-xl text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors" />
                            </div>
                        </div>
                        <div className="max-h-60 overflow-y-auto custom-scrollbar">
                            {emptyText && (
                                <button type="button" onClick={() => { onChange(""); setOpen(false); setQuery(""); }}
                                    className="w-full text-left px-4 py-3 text-sm text-text-tertiary font-bold hover:bg-surface-hover transition-colors">{emptyText}</button>
                            )}
                            {filtered.map(item => (
                                <button key={item.id} type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-4 py-3 text-sm hover:bg-surface-hover transition-colors ${value === item.id ? "bg-violet-500/10 text-violet-500 font-bold" : "text-text-primary font-medium"}`}>
                                    {renderOption(item)}
                                </button>
                            ))}
                            {filtered.length === 0 && <div className="px-4 py-6 text-center text-text-tertiary text-sm font-bold">No results found</div>}
                        </div>
                    </div>
                </>,
                document.body
            )}
        </div>
    );
}

export default function NewQuotePage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [clients, setClients] = useState<Client[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [clientId, setClientId] = useState<number | "">("");
    const [quoteNumber, setQuoteNumber] = useState("QT-0001");
    const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
    const [validUntil, setValidUntil] = useState("");
    const [placeOfSupply, setPlaceOfSupply] = useState(BUSINESS_STATE);
    const [notes, setNotes] = useState("");
    const [terms, setTerms] = useState("This quotation is valid for 30 days from the date of issue.");

    const newItem = (): LineItem => ({ _key: Date.now() + Math.random(), productId: "", description: "", sku: "", hsnCode: "", quantity: 1, unit: "Pcs", rate: 0, discountPercent: 0, gstRate: 18 });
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
            const [cRes, pRes, nRes] = await Promise.all([
                fetch(`${API}/clients?firmId=${currentFirm?.id}`),
                fetch(`${API}/products?firmId=${currentFirm?.id}`),
                fetch(`${API}/quotes/next-number?firmId=${currentFirm?.id}`),
            ]);
            const [cData, pData, nData] = await Promise.all([cRes.json(), pRes.json(), nRes.json()]);
            setClients(Array.isArray(cData) ? cData.filter((c: Client) => c.type === "CUSTOMER" || c.type === "BOTH") : []);
            setProducts(Array.isArray(pData) ? pData.filter((p: Product) => p.isActive) : []);
            if (nData?.nextNumber) setQuoteNumber(nData.nextNumber);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    const isInterState = placeOfSupply !== BUSINESS_STATE;

    function selectProduct(idx: number, pid: number | "") {
        const updated = [...items];
        if (!pid) { updated[idx] = { ...updated[idx], productId: "", description: "", sku: "", hsnCode: "", rate: 0, gstRate: 18, unit: "Pcs" }; }
        else {
            const p = products.find(x => x.id === pid);
            if (p) updated[idx] = { ...updated[idx], productId: p.id, description: p.name, sku: p.sku || "", hsnCode: p.hsnCode || "", rate: p.sellingPrice, gstRate: p.gstRate, unit: p.unit || "Pcs" };
        }
        setItems(updated);
    }

    function updateItem<K extends keyof LineItem>(idx: number, key: K, val: LineItem[K]) {
        setItems(prev => { const u = [...prev]; u[idx] = { ...u[idx], [key]: val }; return u; });
    }

    const calc = useMemo(() => {
        let subtotal = 0, cgstTotal = 0, sgstTotal = 0, igstTotal = 0;
        const rows = items.map(item => {
            const gross = Number(item.quantity) * Number(item.rate);
            const disc = gross * (Number(item.discountPercent) / 100);
            const taxable = gross - disc;
            const gst = Number(item.gstRate);
            const cgst = isInterState ? 0 : (taxable * gst / 2) / 100;
            const sgst = isInterState ? 0 : (taxable * gst / 2) / 100;
            const igst = isInterState ? (taxable * gst) / 100 : 0;
            subtotal += gross; cgstTotal += cgst; sgstTotal += sgst; igstTotal += igst;
            return { ...item, taxable, cgst, sgst, igst, total: taxable + cgst + sgst + igst };
        });
        const taxTotal = cgstTotal + sgstTotal + igstTotal;
        return { rows, subtotal, cgstTotal, sgstTotal, igstTotal, taxTotal, grand: Math.round(subtotal + taxTotal) };
    }, [items, isInterState]);

    const fmt2 = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const inp = "w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:bg-surface focus:outline-none focus:border-violet-500 transition-colors";
    const lbl = "block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1";

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!clientId) { toast.error("Please select a client"); return; }
        if (!items[0]?.description) { toast.error("Please add at least one item"); return; }
        setSaving(true);
        try {
            const res = await fetch(`${API}/quotes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    quoteNumber, date, validUntil: validUntil || undefined,
                    clientId: Number(clientId), placeOfSupply, notes, terms, firmId: currentFirm?.id,
                    items: items.map(it => ({
                        productId: it.productId || undefined, description: it.description,
                        sku: it.sku, hsnCode: it.hsnCode, quantity: Number(it.quantity),
                        unit: it.unit, rate: Number(it.rate), discountPercent: Number(it.discountPercent), gstRate: Number(it.gstRate),
                    })),
                }),
            });
            if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Failed"); }
            const data = await res.json();
            toast.success("Quotation created successfully!");
            router.push(`/quotes/${data.id}`);
        } catch (err: any) { toast.error(err.message); }
        finally { setSaving(false); }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
        </div>
    );

    return (
        <form onSubmit={handleSubmit} className="space-y-6 pb-24">
            {/* Header */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                    <button type="button" onClick={() => router.back()}
                        className="p-2.5 rounded-xl bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary hover:text-text-primary transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black tracking-tight text-text-primary">New Quotation</h1>
                        <p className="text-xs tracking-widest font-bold text-text-tertiary mt-1 uppercase">Customer-facing proposal / proforma</p>
                    </div>
                </div>
                <button type="submit" disabled={saving}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-black uppercase tracking-widest hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)]">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save as Draft
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                <div className="lg:col-span-3 space-y-5">

                    {/* Quote Details */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 space-y-5">
                        <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                            Quote Details
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className={lbl}>Client *</label>
                                <SearchableSelect items={clients} value={clientId} onChange={setClientId}
                                    placeholder="Select client..."
                                    renderLabel={c => c.companyName || c.person?.name || `Client #${c.id}`}
                                    renderOption={c => <div><div className="font-bold">{c.companyName || c.person?.name}</div>{c.gstin && <div className="text-xs text-text-tertiary font-medium">{c.gstin}</div>}</div>} />
                            </div>
                            <div>
                                <label className={lbl}>Quote Number *</label>
                                <input required value={quoteNumber} onChange={e => setQuoteNumber(e.target.value)} className={`${inp} font-mono`} />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className={lbl}>Quote Date *</label>
                                <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={inp} />
                            </div>
                            <div>
                                <label className={lbl}>Valid Until</label>
                                <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className={inp} />
                            </div>
                            <div>
                                <label className={lbl}>Place of Supply</label>
                                <select value={placeOfSupply} onChange={e => setPlaceOfSupply(e.target.value)} className={inp}>
                                    {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Supply Type Indicator */}
                    <div className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-[10px] font-black tracking-widest uppercase ${isInterState
                        ? "bg-purple-500/10 text-purple-500 border border-purple-500/20 shadow-inner"
                        : "bg-violet-500/10 text-violet-500 border border-violet-500/20 shadow-inner"
                        }`}>
                        <div className="w-2 h-2 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
                        {isInterState
                            ? `INTER-STATE SUPPLY — IGST: Rs. ${fmt2(calc.igstTotal)}`
                            : `INTRA-STATE SUPPLY — CGST: Rs. ${fmt2(calc.cgstTotal)} + SGST: Rs. ${fmt2(calc.sgstTotal)}`
                        }
                    </div>

                    {/* Line Items */}
                    <div className="bg-surface rounded-2xl border border-border-base shadow-sm min-h-[400px]">
                        <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                            <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                                Items
                            </h2>
                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface px-3 py-1.5 rounded-full border border-border-base">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                        </div>
                        <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-sm min-w-[1200px]">
                                <thead>
                                    <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                                        <th className="text-left px-5 py-4" style={{ minWidth: '300px' }}>Product / Description</th>
                                        <th className="text-left px-5 py-4" style={{ minWidth: '120px' }}>HSN</th>
                                        <th className="text-right px-5 py-4" style={{ minWidth: '100px' }}>Qty</th>
                                        <th className="text-left px-5 py-4" style={{ minWidth: '100px' }}>Unit</th>
                                        <th className="text-right px-5 py-4" style={{ minWidth: '140px' }}>Rate (Rs. )</th>
                                        <th className="text-right px-5 py-4" style={{ minWidth: '100px' }}>Disc%</th>
                                        <th className="text-right px-5 py-4" style={{ minWidth: '140px' }}>Taxable (Rs. )</th>
                                        <th className="text-right px-5 py-4" style={{ minWidth: '140px' }}>{isInterState ? "IGST (Rs. )" : "CGST+SGST"}</th>
                                        <th className="text-right px-5 py-4" style={{ minWidth: '160px' }}>Total (Rs. )</th>
                                        <th className="w-12 px-5 py-4" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, idx) => {
                                        const row = calc.rows[idx];
                                        return (
                                            <tr key={item._key} className="border-b border-border-base hover:bg-surface-hover transition-colors group">
                                                <td className="px-5 py-4 align-top">
                                                    <div className="space-y-2">
                                                        <SearchableSelect items={products} value={item.productId} onChange={pid => selectProduct(idx, pid)}
                                                            placeholder="Select product..."
                                                            renderLabel={p => p.name}
                                                            renderOption={p => <div><div className="font-bold">{p.name}</div><div className="text-xs text-text-tertiary font-medium">{p.sku && `SKU: ${p.sku}`}{p.hsnCode && ` · HSN: ${p.hsnCode}`}</div></div>}
                                                            emptyText="— Custom item" />
                                                        <input type="text" required placeholder="Description *" value={item.description}
                                                            onChange={e => updateItem(idx, "description", e.target.value)}
                                                            className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm placeholder:text-text-tertiary focus:outline-none focus:border-violet-500 transition-colors" />
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase">GST%</span>
                                                            <select value={item.gstRate} onChange={e => updateItem(idx, "gstRate", Number(e.target.value))}
                                                                className="px-2 py-1 rounded-lg border border-border-base bg-surface text-text-primary text-xs font-bold focus:outline-none focus:border-violet-500 transition-colors">
                                                                {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                                                            </select>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="text" value={item.hsnCode} onChange={e => updateItem(idx, "hsnCode", e.target.value)}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm font-mono focus:outline-none focus:border-violet-500 transition-colors" placeholder="—" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="number" min="0.01" step="any" required value={item.quantity}
                                                        onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="text" value={item.unit} onChange={e => updateItem(idx, "unit", e.target.value)}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm uppercase focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="number" min="0" step="any" required value={item.rate}
                                                        onChange={e => updateItem(idx, "rate", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-5">
                                                    <input type="number" min="0" max="100" step="any" value={item.discountPercent}
                                                        onChange={e => updateItem(idx, "discountPercent", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm text-right font-mono focus:outline-none focus:border-violet-500 transition-colors" />
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 text-right">
                                                    <span className="text-text-secondary font-mono text-sm font-medium">{fmt2(row?.taxable || 0)}</span>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 text-right">
                                                    <span className="text-violet-500 font-mono text-sm font-bold">
                                                        {fmt2(isInterState ? (row?.igst || 0) : ((row?.cgst || 0) + (row?.sgst || 0)))}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 text-right">
                                                    <span className="text-text-primary font-mono text-sm font-black">{fmt2(row?.total || 0)}</span>
                                                </td>
                                                <td className="px-5 py-4 align-top pt-7 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button type="button" onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                                                        className="p-2 rounded-xl text-text-tertiary hover:text-red-500 hover:bg-red-500/10 transition-colors">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="p-4 border-t border-border-base bg-surface-highlight flex justify-center">
                            <button type="button" onClick={() => setItems([...items, newItem()])}
                                className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-dashed border-border-base text-text-secondary text-xs font-bold uppercase tracking-widest hover:border-violet-500 hover:text-violet-500 transition-colors">
                                <Plus className="w-4 h-4" /> Add Line Item
                            </button>
                        </div>
                    </div>

                    {/* Notes + Terms */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <label className={lbl}>Notes</label>
                            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
                                placeholder="Any notes for the client..." className={`${inp} resize-none`} />
                        </div>
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <label className={lbl}>Terms &amp; Conditions</label>
                            <textarea rows={3} value={terms} onChange={e => setTerms(e.target.value)}
                                placeholder="Payment terms, validity, etc." className={`${inp} resize-none`} />
                        </div>
                    </div>
                </div>

                {/* Totals */}
                <div>
                    <div className="sticky top-6 bg-surface rounded-2xl border border-border-base p-6 space-y-4 shadow-sm">
                        <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-6">
                            <span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>
                            Summary
                        </h2>
                        <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">Subtotal</span><span className="font-mono text-text-primary">Rs. {fmt2(calc.subtotal)}</span></div>
                        <div className="border-t border-border-base pt-4 space-y-3">
                            {isInterState
                                ? <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">IGST</span><span className="font-mono text-violet-500">Rs. {fmt2(calc.igstTotal)}</span></div>
                                : (<><div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">CGST</span><span className="font-mono text-violet-500">Rs. {fmt2(calc.cgstTotal)}</span></div>
                                    <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">SGST</span><span className="font-mono text-violet-500">Rs. {fmt2(calc.sgstTotal)}</span></div></>)
                            }
                            <div className="flex justify-between text-sm font-bold pt-1"><span className="text-text-primary">Total Tax</span><span className="font-mono text-text-primary">Rs. {fmt2(calc.taxTotal)}</span></div>
                        </div>
                        <div className="border-t border-border-base pt-5 pb-2">
                            <div className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mb-1.5">Grand Total</div>
                            <div className="text-4xl font-black text-violet-500 font-mono tracking-tight">Rs. {calc.grand.toLocaleString("en-IN")}</div>
                        </div>
                        <button type="submit" disabled={saving}
                            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-violet-600 text-white font-black uppercase tracking-widest text-xs hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)] mt-2">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Save as Draft
                        </button>
                    </div>
                </div>
            </div>
        </form>
    );
}
