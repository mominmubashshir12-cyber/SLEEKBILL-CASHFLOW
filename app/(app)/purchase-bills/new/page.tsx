"use client";
import { toast } from "sonner";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import {
    ArrowLeft, Plus, Trash2, Save, Loader2,
    Search, ChevronDown, ArrowUpCircle
} from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

const INDIAN_STATES = [
    "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli", "Daman and Diu", "Delhi", "Goa",
    "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
    "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
];
const BUSINESS_STATE = "Maharashtra";
const GST_RATES = [0, 5, 12, 18, 28];

interface Client {
    id: number;
    companyName?: string;
    person?: { name: string };
    gstin?: string;
    type: string;
}

interface Product {
    id: number;
    name: string;
    sku?: string;
    hsnCode?: string;
    unit?: string;
    purchasePrice: number;
    gstRate: number;
    isActive: boolean;
}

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

// ─── Searchable Select (same pattern as invoice creation) ───────────────────
function SearchableSelect<T extends { id: number }>({
    items, value, onChange, placeholder, renderLabel, renderOption, emptyText,
}: {
    items: T[];
    value: number | "";
    onChange: (id: number | "") => void;
    placeholder: string;
    renderLabel: (item: T) => string;
    renderOption: (item: T) => React.ReactNode;
    emptyText?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const filtered = items.filter(i => renderLabel(i).toLowerCase().includes(query.toLowerCase()));
    const selected = value ? items.find(i => i.id === value) : null;

    return (
        <div className={`relative ${open ? "z-[60]" : ""}`}>
            <button type="button" onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary transition">
                <span className={selected ? "text-text-primary" : "text-text-tertiary"}>
                    {selected ? renderLabel(selected) : placeholder}
                </span>
                <ChevronDown className={`w-4 h-4 text-text-tertiary shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-surface border border-border-base rounded-xl shadow-2xl overflow-hidden">
                        <div className="p-2 border-b border-border-base">
                            <div className="relative">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-tertiary" />
                                <input autoFocus type="text" placeholder="Search..." value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    className="w-full pl-8 pr-3 py-1.5 bg-surface-highlight border border-border-base rounded-lg text-text-primary text-xs focus:outline-none focus:border-brand-primary" />
                            </div>
                        </div>
                        <div className="max-h-48 overflow-y-auto custom-scrollbar">
                            {emptyText && (
                                <button type="button" onClick={() => { onChange(""); setOpen(false); setQuery(""); }}
                                    className="w-full text-left px-3 py-2 text-sm font-medium text-text-secondary hover:bg-surface-hover hover:text-text-primary transition">{emptyText}</button>
                            )}
                            {filtered.map(item => (
                                <button key={item.id} type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-3 py-2 text-sm hover:bg-surface-hover transition ${value === item.id ? "bg-brand-primary/10 text-brand-primary font-bold" : "text-text-primary font-medium"}`}>
                                    {renderOption(item)}
                                </button>
                            ))}
                            {filtered.length === 0 && <div className="px-3 py-4 text-center text-text-tertiary text-xs font-semibold">No results</div>}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function NewPurchaseBillPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();

    const [vendors, setVendors] = useState<Client[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // Header fields
    const [vendorId, setVendorId] = useState<number | "">("");
    const [billNumber, setBillNumber] = useState(`PB-${Date.now().toString().slice(-6)}`);
    const [vendorBillNo, setVendorBillNo] = useState("");
    const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
    const [dueDate, setDueDate] = useState("");
    const [placeOfSupply, setPlaceOfSupply] = useState(BUSINESS_STATE);
    const [notes, setNotes] = useState("");

    const newItem = (): LineItem => ({
        _key: Date.now() + Math.random(),
        productId: "", description: "", sku: "", hsnCode: "",
        quantity: 1, unit: "PCS", rate: 0, discountPercent: 0, gstRate: 18,
    });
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
                fetch(`${API}/purchase-bills/next-number?firmId=${currentFirm?.id}`),
            ]);
            const [cData, pData, nData] = await Promise.all([cRes.json(), pRes.json(), nRes.json()]);
            // Filter only VENDOR / BOTH types
            const vendorList = Array.isArray(cData)
                ? cData.filter((c: Client) => c.type === "VENDOR" || c.type === "BOTH")
                : [];
            setVendors(vendorList);
            setProducts(Array.isArray(pData) ? pData.filter((p: Product) => p.isActive) : []);
            if (nData?.nextNumber) setBillNumber(nData.nextNumber);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    // ── GST type
    const isInterState = placeOfSupply !== BUSINESS_STATE;

    // ── Line item helpers
    function selectProduct(idx: number, pid: number | "") {
        const updated = [...items];
        if (!pid) {
            updated[idx] = { ...updated[idx], productId: "", description: "", sku: "", hsnCode: "", rate: 0, gstRate: 18, unit: "PCS" };
        } else {
            const p = products.find(x => x.id === pid);
            if (p) updated[idx] = {
                ...updated[idx], productId: p.id,
                description: p.name, sku: p.sku || "",
                hsnCode: p.hsnCode || "",
                rate: p.purchasePrice,   // use purchasePrice for purchase bills
                gstRate: p.gstRate, unit: p.unit || "PCS",
            };
        }
        setItems(updated);
    }

    function updateItem<K extends keyof LineItem>(idx: number, key: K, val: LineItem[K]) {
        const updated = [...items];
        updated[idx] = { ...updated[idx], [key]: val };
        setItems(updated);
    }

    // ── Calculations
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
            const total = taxable + cgst + sgst + igst;
            subtotal += gross;
            cgstTotal += cgst; sgstTotal += sgst; igstTotal += igst;
            return { ...item, gross, taxable, cgst, sgst, igst, total };
        });
        const taxTotal = cgstTotal + sgstTotal + igstTotal;
        const pre = subtotal + taxTotal;
        const roundOff = Math.round(pre) - pre;
        const grand = Math.round(pre);
        return { rows, subtotal, cgstTotal, sgstTotal, igstTotal, taxTotal, roundOff, grand };
    }, [items, isInterState]);

    const fmt2 = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // ── Submit
    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!vendorId) { toast.error("Please select a vendor"); return; }
        if (!items[0]?.description) { toast.error("Please add at least one item"); return; }
        setSaving(true);
        try {
            const res = await fetch(`${API}/purchase-bills`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    clientId: Number(vendorId),
                    billNumber, vendorBillNo: vendorBillNo || undefined,
                    date, dueDate: dueDate || undefined,
                    placeOfSupply, notes: notes || undefined, firmId: currentFirm?.id,
                    items: items.map(it => ({
                        productId: it.productId || undefined,
                        description: it.description,
                        sku: it.sku,
                        hsnCode: it.hsnCode,
                        quantity: Number(it.quantity),
                        unit: it.unit,
                        rate: Number(it.rate),
                        discountPercent: Number(it.discountPercent),
                        gstRate: Number(it.gstRate),
                    })),
                }),
            });
            if (!res.ok) { const err = await res.json(); throw new Error(err.error || "Failed"); }
            const data = await res.json();
            toast.success("Purchase Bill created successfully!");
            router.push(`/purchase-bills/`);
        } catch (err: any) {
            toast.error(err.message);
        } finally { setSaving(false); }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
        </div>
    );

    const inp = "w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm font-medium focus:outline-none focus:border-brand-primary transition-colors";
    const lbl = "block text-[10px] font-black tracking-widest text-text-secondary uppercase mb-2";

    return (
        <form onSubmit={handleSubmit} className="space-y-6 pb-24">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button type="button" onClick={() => router.back()}
                        className="p-2.5 rounded-xl bg-surface border border-border-base text-text-secondary hover:bg-surface-hover hover:text-text-primary transition-colors shadow-sm">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black text-text-primary tracking-tight">Create Purchase Bill</h1>
                        <p className="text-xs font-bold text-text-tertiary tracking-wide mt-1 flex items-center gap-1.5">
                            <ArrowUpCircle className="w-4 h-4 text-emerald-500" />
                            Saves bill &amp; adds stock IN automatically
                        </p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button type="button" onClick={() => router.back()}
                        className="px-5 py-2.5 rounded-xl border border-border-base text-text-secondary font-bold text-sm hover:bg-surface hover:text-text-primary transition-colors shadow-sm">Cancel</button>
                    <button type="submit" disabled={saving}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-black tracking-wide hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.25)]">
                        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save Purchase Bill
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

                {/* ── Left: Form ─────────────────────────────────────────────── */}
                <div className="lg:col-span-3 space-y-5">

                    {/* Bill Details */}
                    <div className="bg-surface rounded-3xl border border-border-base p-6 sm:p-8 space-y-6 shadow-sm">
                        <h2 className="text-xs font-black tracking-widest text-text-tertiary uppercase">Bill Details</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className={lbl}>Vendor *</label>
                                <SearchableSelect
                                    items={vendors}
                                    value={vendorId}
                                    onChange={setVendorId}
                                    placeholder="Select vendor..."
                                    renderLabel={v => v.companyName || v.person?.name || `Vendor #${v.id}`}
                                    renderOption={v => (
                                        <div>
                                            <div className="font-bold text-sm tracking-tight">{v.companyName || v.person?.name}</div>
                                            {v.gstin && <div className="text-xs text-text-tertiary font-mono font-medium mt-0.5">{v.gstin}</div>}
                                        </div>
                                    )}
                                />
                            </div>
                            <div>
                                <label className={lbl}>Internal Bill # *</label>
                                <input type="text" required value={billNumber}
                                    onChange={e => setBillNumber(e.target.value)} className={`${inp} font-mono`} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div>
                                <label className={lbl}>Vendor's Bill / Invoice #</label>
                                <input type="text" value={vendorBillNo} placeholder="e.g. VD-20250301"
                                    onChange={e => setVendorBillNo(e.target.value)} className={`${inp} font-mono`} />
                            </div>
                            <div>
                                <label className={lbl}>Bill Date *</label>
                                <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={inp} />
                            </div>
                            <div>
                                <label className={lbl}>Due Date</label>
                                <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className={inp} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className={lbl}>Place of Supply</label>
                                <select value={placeOfSupply} onChange={e => setPlaceOfSupply(e.target.value)} className={inp}>
                                    {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                            <div className="flex items-end">
                                <div className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold tracking-wide shadow-sm ${isInterState
                                    ? "bg-purple-500/10 text-purple-500 border border-purple-500/20"
                                    : "bg-brand-primary/10 text-brand-primary border border-brand-primary/20"
                                    }`}>
                                    <div className="w-1.5 h-1.5 rounded-full bg-current" />
                                    {isInterState
                                        ? `INTER-STATE — IGST: Rs. ${fmt2(calc.igstTotal)}`
                                        : `INTRA-STATE — CGST: Rs. ${fmt2(calc.cgstTotal)} + SGST: Rs. ${fmt2(calc.sgstTotal)}`
                                    }
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Line Items */}
                    <div className="bg-surface rounded-3xl border border-border-base shadow-sm min-h-[400px]">
                        <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                            <h2 className="text-xs font-black tracking-widest text-text-tertiary uppercase flex items-center gap-3">
                                Line Items
                                <span className="flex items-center gap-1 bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded text-[10px] font-bold tracking-wide normal-case border border-emerald-500/20">
                                    <ArrowUpCircle className="w-3 h-3" /> Adds stock IN
                                </span>
                            </h2>
                            <span className="text-xs font-bold tracking-widest uppercase text-text-tertiary">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                        </div>

                        <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-sm min-w-[1200px]">
                                <thead>
                                    <tr className="bg-surface-highlight border-b border-border-base text-[10px] font-black tracking-widest text-text-tertiary uppercase">
                                        <th className="text-left px-4 py-4" style={{ minWidth: '300px' }}>Product / Description</th>
                                        <th className="text-left px-4 py-4" style={{ minWidth: '120px' }}>HSN</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '100px' }}>Qty</th>
                                        <th className="text-left px-4 py-4" style={{ minWidth: '100px' }}>Unit</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '140px' }}>Buy Rate (Rs. )</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '100px' }}>Disc%</th>
                                        <th className="text-center px-4 py-4" style={{ minWidth: '100px' }}>GST%</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '140px' }}>Taxable (Rs. )</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '140px' }}>
                                            {isInterState ? "IGST (Rs. )" : "CGST+SGST (Rs. )"}
                                        </th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '160px' }}>Total (Rs. )</th>
                                        <th className="w-10"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, idx) => {
                                        const row = calc.rows[idx];
                                        return (
                                            <tr key={item._key} className="border-b border-border-base last:border-0 hover:bg-surface-hover/30 transition-colors group">
                                                <td className="px-4 py-4 align-top">
                                                    <div className="space-y-2">
                                                        <SearchableSelect
                                                            items={products}
                                                            value={item.productId}
                                                            onChange={pid => selectProduct(idx, pid)}
                                                            placeholder="Select product..."
                                                            renderLabel={p => p.name}
                                                            renderOption={p => (
                                                                <div>
                                                                    <div className="font-bold text-sm tracking-tight">{p.name}</div>
                                                                    <div className="text-xs text-text-secondary font-medium mt-0.5">{p.sku && `SKU: ${p.sku}`} {p.hsnCode && `· HSN: ${p.hsnCode}`}</div>
                                                                </div>
                                                            )}
                                                            emptyText="— Custom item"
                                                        />
                                                        <input type="text" required placeholder="Description *" value={item.description}
                                                            onChange={e => updateItem(idx, "description", e.target.value)}
                                                            className="w-full px-3 py-2 rounded-xl border border-border-base bg-surface text-text-primary text-sm font-medium placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary transition-colors" />
                                                    </div>
                                                </td>
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="text" value={item.hsnCode}
                                                        onChange={e => updateItem(idx, "hsnCode", e.target.value)}
                                                        className="w-full px-3 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-xs font-mono font-medium focus:outline-none focus:bg-surface focus:border-brand-primary transition-colors" placeholder="—" />
                                                </td>
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="number" min="0.01" step="any" required value={item.quantity}
                                                        onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-sm text-right font-mono font-bold focus:outline-none focus:bg-surface focus:border-brand-primary transition-colors" />
                                                </td>
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="text" value={item.unit}
                                                        onChange={e => updateItem(idx, "unit", e.target.value)}
                                                        className="w-full px-3 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-xs font-bold uppercase tracking-wider focus:outline-none focus:bg-surface focus:border-brand-primary transition-colors" />
                                                </td>
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="number" min="0" step="any" required value={item.rate}
                                                        onChange={e => updateItem(idx, "rate", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-sm text-right font-mono font-bold focus:outline-none focus:bg-surface focus:border-brand-primary transition-colors" />
                                                </td>
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="number" min="0" max="100" step="any" value={item.discountPercent}
                                                        onChange={e => updateItem(idx, "discountPercent", Number(e.target.value))}
                                                        className="w-full px-3 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-sm text-right font-mono font-bold focus:outline-none focus:bg-surface focus:border-brand-primary transition-colors" />
                                                </td>
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <select value={item.gstRate}
                                                        onChange={e => updateItem(idx, "gstRate", Number(e.target.value))}
                                                        className="w-full px-2 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-sm font-bold focus:outline-none focus:bg-surface focus:border-brand-primary transition-colors">
                                                        {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
                                                    </select>
                                                </td>
                                                <td className="px-4 py-4 align-top pt-6 text-right">
                                                    <span className="text-text-secondary font-mono text-xs font-semibold">{fmt2(row?.taxable || 0)}</span>
                                                </td>
                                                <td className="px-4 py-4 align-top pt-6 text-right">
                                                    <span className="text-blue-500 font-mono text-xs font-bold">
                                                        {fmt2(isInterState ? (row?.igst || 0) : ((row?.cgst || 0) + (row?.sgst || 0)))}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-4 align-top pt-6 text-right">
                                                    <span className="text-text-primary font-mono text-sm font-black">{fmt2(row?.total || 0)}</span>
                                                </td>
                                                <td className="px-2 py-4 align-top pt-5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button type="button" onClick={() => items.length > 1 && setItems(items.filter((_, i) => i !== idx))}
                                                        className="p-2 rounded-xl text-text-tertiary hover:text-rose-500 hover:bg-rose-500/10 transition-colors">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {/* Spacer for dropdowns */}
                                    <tr className="h-40 pointer-events-none">
                                        <td colSpan={11}></td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        <div className="p-4 border-t border-border-base border-dashed bg-surface-highlight/30">
                            <button type="button" onClick={() => setItems([...items, newItem()])}
                                className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border-base bg-surface text-text-secondary text-xs font-bold uppercase tracking-widest hover:text-text-primary shadow-sm hover:shadow-md transition-all">
                                <Plus className="w-4 h-4" /> Add Line Item
                            </button>
                        </div>
                    </div>

                    {/* Notes */}
                    <div className="bg-surface rounded-3xl border border-border-base p-6 sm:p-8 space-y-4 shadow-sm">
                        <label className={lbl}>Notes / Remarks</label>
                        <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)}
                            placeholder="Any remarks about this purchase..."
                            className={`${inp} resize-none`} />
                    </div>
                </div>

                {/* ── Right: Totals ─────────────────────────────────────────── */}
                <div>
                    <div className="sticky top-6 bg-surface rounded-3xl border border-border-base p-6 sm:p-8 space-y-4 shadow-sm">
                        <h2 className="text-xs font-black tracking-widest text-text-tertiary uppercase mb-6">Summary</h2>

                        <TRow label="Subtotal" value={`Rs. ${fmt2(calc.subtotal)}`} />
                        <div className="border-t border-border-base pt-4 space-y-3">
                            {isInterState
                                ? <TRow label="IGST" value={`Rs. ${fmt2(calc.igstTotal)}`} cls="text-purple-500" />
                                : <>
                                    <TRow label="CGST" value={`Rs. ${fmt2(calc.cgstTotal)}`} cls="text-blue-500" />
                                    <TRow label="SGST" value={`Rs. ${fmt2(calc.sgstTotal)}`} cls="text-blue-500" />
                                </>
                            }
                            <TRow label="Total Tax" value={`Rs. ${fmt2(calc.taxTotal)}`} bold />
                        </div>
                        {calc.roundOff !== 0 && <TRow label="Round Off" value={`Rs. ${fmt2(calc.roundOff)}`} cls="text-text-secondary text-xs" />}

                        <div className="border-t border-border-base pt-5">
                            <div className="text-xs font-black text-text-tertiary uppercase tracking-widest mb-1.5">Total Payable</div>
                            <div className="text-4xl font-black text-brand-primary font-mono tracking-tighter">Rs. {calc.grand.toLocaleString("en-IN")}</div>
                        </div>

                        <button type="submit" disabled={saving}
                            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-brand-primary text-white font-black hover:bg-blue-600 disabled:opacity-50 transition-colors mt-6 text-sm tracking-widest uppercase shadow-[0_8px_20px_rgba(59,130,246,0.3)]">
                            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                            Save Purchase Bill
                        </button>
                    </div>
                </div>
            </div>
        </form>
    );
}

function TRow({ label, value, bold, cls = "" }: { label: string; value: string; bold?: boolean; cls?: string }) {
    return (
        <div className="flex items-center justify-between mb-3 last:mb-0">
            <span className={`text-sm ${bold ? "text-text-primary font-black" : "text-text-secondary font-bold"}`}>{label}</span>
            <span className={`font-mono text-sm ${bold ? "text-text-primary font-black" : "text-text-primary font-semibold"} ${cls}`}>{value}</span>
        </div>
    );
}
