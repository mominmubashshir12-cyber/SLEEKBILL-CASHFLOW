"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { ArrowLeft, Plus, Trash2, Save, Loader2, Search, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

// ─── Indian States ─────────────────────────────────────────────────────────────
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
const UNITS = ["PCS", "BOX", "NOS", "KGS", "SET", "PKT", "ROLL", "MTR", "SQM", "SFT"];

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Client {
    id: number;
    companyName?: string;
    person?: { id: number; name: string };
    gstin?: string;
    state?: string;
    type: string;
}

interface Product {
    id: number;
    name: string;
    sku?: string;
    description?: string;
    hsnCode?: string;
    unit?: string;
    sellingPrice: number;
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

// ─── Searchable Select ──────────────────────────────────────────────────────────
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

    const filtered = items.filter(i =>
        renderLabel(i).toLowerCase().includes(query.toLowerCase())
    );
    const selected = value ? items.find(i => i.id === value) : null;

    return (
        <div className={`relative ${open ? "z-[60]" : ""}`}>
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:outline-none focus:border-brand-primary focus:bg-surface transition-colors"
            >
                <span className={selected ? "text-text-primary font-bold" : "text-text-tertiary font-medium"}>
                    {selected ? renderLabel(selected) : placeholder}
                </span>
                <ChevronDown className={`w-4 h-4 text-text-tertiary shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-surface border border-border-base rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="p-2 border-b border-border-base bg-surface-highlight">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="Search..."
                                    value={query}
                                    onChange={e => setQuery(e.target.value)}
                                    className="w-full pl-9 pr-3 py-2 bg-surface text-text-primary border border-border-base rounded-lg text-sm focus:outline-none focus:border-brand-primary transition-colors"
                                />
                            </div>
                        </div>
                        <div className="max-h-56 overflow-y-auto custom-scrollbar">
                            {emptyText && (
                                <button
                                    type="button"
                                    onClick={() => { onChange(""); setOpen(false); setQuery(""); }}
                                    className="w-full text-left px-4 py-3 text-sm font-medium text-text-tertiary hover:bg-surface-highlight hover:text-text-secondary transition-colors"
                                >
                                    {emptyText}
                                </button>
                            )}
                            {filtered.map(item => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => { onChange(item.id); setOpen(false); setQuery(""); }}
                                    className={`w-full text-left px-4 py-3 text-sm transition-colors border-l-2 ${value === item.id ? "bg-brand-primary/10 text-brand-primary border-brand-primary" : "text-text-primary border-transparent hover:bg-surface-highlight"}`}
                                >
                                    {renderOption(item)}
                                </button>
                            ))}
                            {filtered.length === 0 && (
                                <div className="px-4 py-6 text-center text-text-tertiary text-sm font-medium">No results</div>
                            )}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function NewInvoicePage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();

    const [clients, setClients] = useState<Client[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [activeGstIdx, setActiveGstIdx] = useState<number | null>(null);
    const [activeUnitIdx, setActiveUnitIdx] = useState<number | null>(null);

    // Header fields
    const [invoiceNumber, setInvoiceNumber] = useState("");
    const [clientId, setClientId] = useState<number | "">("");
    const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
    const [dueDate, setDueDate] = useState(() => {
        const d = new Date(); d.setDate(d.getDate() + 15); return d.toISOString().split("T")[0];
    });
    const [placeOfSupply, setPlaceOfSupply] = useState(BUSINESS_STATE);
    const [discountPercent, setDiscountPercent] = useState(0);
    const [notes, setNotes] = useState("");
    const [terms, setTerms] = useState("");

    // Line items
    const newItem = (): LineItem => ({
        _key: Date.now() + Math.random(),
        productId: "", description: "", sku: "", hsnCode: "",
        quantity: 1, unit: "PCS", rate: 0, discountPercent: 0, gstRate: 18,
    });
    const [items, setItems] = useState<LineItem[]>([newItem()]);

    useEffect(() => {
        if (currentFirm) {
            loadInitial();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [currentFirm, isFirmsLoading]);

    async function loadInitial() {
        try {
            setLoading(true);
            const [cRes, pRes, nRes] = await Promise.all([
                fetch(`${API}/clients?type=CUSTOMER&firmId=${currentFirm?.id}`),
                fetch(`${API}/products?firmId=${currentFirm?.id}`),
                fetch(`${API}/invoices/next-number?firmId=${currentFirm?.id}`),
            ]);
            const [cData, pData, nData] = await Promise.all([cRes.json(), pRes.json(), nRes.json()]);
            setClients(Array.isArray(cData) ? cData : []);
            setProducts(Array.isArray(pData) ? pData.filter((p: Product) => p.isActive) : []);
            setInvoiceNumber(nData?.nextNumber || "INV-001");
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    // ─── GST: intra vs inter state
    const isInterState = placeOfSupply !== BUSINESS_STATE;

    // ─── Line item helpers
    function selectProduct(index: number, pid: number | "") {
        const updated = [...items];
        if (!pid) {
            updated[index] = { ...updated[index], productId: "", description: "", sku: "", hsnCode: "", rate: 0, gstRate: 18, unit: "PCS" };
        } else {
            const p = products.find(x => x.id === pid);
            if (p) updated[index] = {
                ...updated[index], productId: p.id,
                description: p.name, sku: p.sku || "",
                hsnCode: p.hsnCode || "", rate: p.sellingPrice,
                gstRate: p.gstRate, unit: p.unit || "PCS",
            };
        }
        setItems(updated);
    }

    function updateItem<K extends keyof LineItem>(index: number, key: K, val: LineItem[K]) {
        const updated = [...items];
        updated[index] = { ...updated[index], [key]: val };
        setItems(updated);
    }

    function removeItem(index: number) {
        if (items.length > 1) setItems(items.filter((_, i) => i !== index));
    }

    // ─── Calculations (live preview)
    const calc = useMemo(() => {
        let subtotal = 0;
        let cgstTotal = 0, sgstTotal = 0, igstTotal = 0;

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
            cgstTotal += cgst;
            sgstTotal += sgst;
            igstTotal += igst;
            return { ...item, gross, taxable, cgst, sgst, igst, total };
        });

        // Invoice-level discount applied proportionally
        const invDisc = (Number(discountPercent) / 100);
        const discAmount = subtotal * invDisc;
        const taxableNet = rows.reduce((s, r) => s + r.taxable, 0) - discAmount;
        cgstTotal *= (1 - invDisc);
        sgstTotal *= (1 - invDisc);
        igstTotal *= (1 - invDisc);
        const taxTotal = cgstTotal + sgstTotal + igstTotal;
        const pre = Math.max(0, taxableNet) + taxTotal;
        const roundOff = Math.round(pre) - pre;
        const grand = Math.round(pre);

        return { rows, subtotal, discAmount, taxableNet: Math.max(0, taxableNet), cgstTotal, sgstTotal, igstTotal, taxTotal, roundOff, grand };
    }, [items, isInterState, discountPercent]);

    // ─── Submit
    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!clientId) { toast.error("Please select a client"); return; }
        if (!items[0]?.description) { toast.error("Please add at least one item"); return; }

        setSubmitting(true);
        try {
            const res = await fetch(`${API}/invoices`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    invoiceNumber, date, dueDate: dueDate || null,
                    clientId: Number(clientId), placeOfSupply,
                    discountPercent: Number(discountPercent),
                    notes, terms, firmId: currentFirm?.id,
                    items: items.map(it => ({
                        productId: it.productId || null,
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
            if (!res.ok) { const err = await res.json(); throw new Error(err.error || "Failed to create invoice"); }
            const data = await res.json();
            toast.success("Invoice created successfully!");
            router.push(`/invoices/`);
        } catch (err: any) {
            toast.error(err.message || "Failed to create invoice");
        } finally {
            setSubmitting(false);
        }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
        </div>
    );

    const inp = "w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:outline-none focus:border-brand-primary focus:bg-surface transition-colors";
    const lbl = "block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-2 pl-1";
    const fmt = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return (
        <form onSubmit={handleSubmit} className="space-y-6 pb-24">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button type="button" onClick={() => router.back()}
                        className="p-2.5 rounded-xl bg-surface-highlight border border-border-base hover:bg-surface-hover transition-colors">
                        <ArrowLeft className="w-5 h-5 text-text-secondary" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-black text-text-primary tracking-tight">Create Invoice</h1>
                        <p className="text-xs font-bold tracking-widest text-text-tertiary mt-1 uppercase">Generate a new GST tax invoice</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button type="button" onClick={() => router.back()}
                        className="px-5 py-2.5 rounded-xl border border-border-base text-text-secondary font-bold text-xs uppercase tracking-widest hover:bg-surface-highlight transition-colors">
                        Cancel
                    </button>
                    <button type="submit" disabled={submitting}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-primary text-white font-black text-xs uppercase tracking-widest hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                    >
                        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Create Invoice
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                {/* ── Left: Main Form ──────────────────────────────────────── */}
                <div className="lg:col-span-3 space-y-6">

                    {/* Basic Info Card */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 space-y-6 shadow-sm">
                        <h2 className="text-xs font-bold tracking-widest text-text-tertiary uppercase border-b border-border-base pb-3">Invoice Details</h2>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {/* Client */}
                            <div>
                                <label className={lbl}>Billed To (Client) *</label>
                                <SearchableSelect
                                    items={clients}
                                    value={clientId}
                                    onChange={setClientId}
                                    placeholder="Select client..."
                                    renderLabel={c => c.companyName || c.person?.name || `Client #${c.id}`}
                                    renderOption={c => (
                                        <div>
                                            <div className="font-bold text-text-primary">{c.companyName || c.person?.name}</div>
                                            {c.gstin && <div className="text-xs text-text-tertiary font-mono font-medium mt-0.5">{c.gstin}</div>}
                                        </div>
                                    )}
                                />
                            </div>

                            {/* Invoice Number */}
                            <div>
                                <label className={lbl}>Invoice Number *</label>
                                <input type="text" required value={invoiceNumber}
                                    onChange={e => setInvoiceNumber(e.target.value)}
                                    className={`${inp} font-mono font-bold text-brand-primary bg-brand-primary/5 focus:bg-brand-primary/10 border-brand-primary/30`} />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                            {/* Date */}
                            <div>
                                <label className={lbl}>Invoice Date *</label>
                                <input type="date" required value={date} onChange={e => setDate(e.target.value)} className={inp} />
                            </div>
                            {/* Due Date */}
                            <div>
                                <label className={lbl}>Due Date</label>
                                <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className={inp} />
                            </div>
                            {/* Place of Supply */}
                            <div>
                                <label className={lbl}>Place of Supply</label>
                                <select value={placeOfSupply} onChange={e => setPlaceOfSupply(e.target.value)} className={inp}>
                                    {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* GST mode indicator */}
                        <div className={`inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-bold tracking-wide ${isInterState
                            ? "bg-purple-500/10 text-purple-500 border border-purple-500/20 shadow-inner"
                            : "bg-brand-primary/10 text-brand-primary border border-brand-primary/20 shadow-inner"
                            }`}>
                            <div className="w-2 h-2 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
                            {isInterState
                                ? `INTER-STATE SUPPLY — IGST: Rs. ${fmt(calc.igstTotal)}`
                                : `INTRA-STATE SUPPLY — CGST: Rs. ${fmt(calc.cgstTotal)} + SGST: Rs. ${fmt(calc.sgstTotal)}`
                            }
                        </div>
                    </div>

                    {/* Line Items Table */}
                    <div className="bg-surface rounded-2xl border border-border-base shadow-sm min-h-[400px]">
                        <div className="px-6 py-4 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                            <h2 className="text-xs font-bold tracking-widest text-text-tertiary uppercase">Line Items</h2>
                            <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface px-3 py-1.5 rounded-full border border-border-base">{items.length} item{items.length !== 1 ? "s" : ""}</span>
                        </div>

                        <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-sm min-w-[1200px]">
                                <thead>
                                    <tr className="bg-surface border-b border-border-base text-[10px] font-black tracking-widest text-text-tertiary uppercase">
                                        <th className="text-left px-4 py-4" style={{ minWidth: '300px' }}>Product / Description</th>
                                        <th className="text-left px-4 py-4" style={{ minWidth: '120px' }}>HSN</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '100px' }}>Qty</th>
                                        <th className="text-left px-4 py-4" style={{ minWidth: '100px' }}>Unit</th>
                                        <th className="text-center px-4 py-4" style={{ minWidth: '100px' }}>GST %</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '140px' }}>Rate (Rs. )</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '100px' }}>Disc %</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '140px' }}>Taxable (Rs. )</th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '140px' }}>
                                            {isInterState ? "IGST (Rs. )" : "CGST+SGST (Rs. )"}
                                        </th>
                                        <th className="text-right px-4 py-4" style={{ minWidth: '160px' }}>Total (Rs. )</th>
                                        <th className="w-12"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, idx) => {
                                        const row = calc.rows[idx];
                                        return (
                                            <tr key={item._key} className="border-b border-border-base group hover:bg-surface-hover/50 transition-colors">

                                                {/* Product + Description */}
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
                                                                    <div className="font-bold text-text-primary">{p.name}</div>
                                                                    <div className="text-[10px] font-bold tracking-widest text-text-tertiary mt-1 uppercase">{p.sku && `SKU: ${p.sku}`} {p.hsnCode && `· HSN: ${p.hsnCode}`}</div>
                                                                </div>
                                                            )}
                                                            emptyText="— Custom item (no product)"
                                                        />
                                                        <input
                                                            type="text" required
                                                            placeholder="Description *"
                                                            value={item.description}
                                                            onChange={e => updateItem(idx, "description", e.target.value)}
                                                            className="w-full px-4 py-2 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary focus:bg-surface transition-colors font-medium"
                                                        />
                                                        <div className="flex items-center gap-2 px-1">
                                                            <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-tight">Tax Breakdown:</span>
                                                            <span className="text-[10px] font-mono font-bold text-brand-primary">
                                                                {isInterState
                                                                    ? `IGST (Rs. ${fmt(row?.igst || 0)})`
                                                                    : `CGST (Rs. ${fmt(row?.cgst || 0)}) + SGST (Rs. ${fmt(row?.sgst || 0)})`
                                                                }
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* HSN */}
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="text" value={item.hsnCode}
                                                        onChange={e => updateItem(idx, "hsnCode", e.target.value)}
                                                        className="w-full px-3 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary/50 transition-colors"
                                                        placeholder="—" />
                                                </td>

                                                {/* Qty */}
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="number" min="0.01" step="any" required
                                                        value={item.quantity}
                                                        onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                                        className="w-full px-3 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs text-right font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary/50 transition-colors" />
                                                </td>

                                                {/* Unit */}
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <div className="relative group/unit">
                                                        <input type="text"
                                                            value={item.unit}
                                                            onFocus={() => setActiveUnitIdx(idx)}
                                                            onBlur={() => setTimeout(() => setActiveUnitIdx(null), 200)}
                                                            onChange={e => updateItem(idx, "unit", e.target.value)}
                                                            className="w-full pl-3 pr-8 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs uppercase font-bold tracking-widest focus:bg-surface focus:outline-none focus:border-brand-primary/50 transition-colors" />
                                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-text-tertiary group-hover/unit:text-brand-primary transition-colors">
                                                            <ChevronDown className="w-3.5 h-3.5" />
                                                        </div>

                                                        {activeUnitIdx === idx && (
                                                            <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-surface border border-border-base rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                                                                <div className="p-1.5 grid grid-cols-1 gap-1 max-h-48 overflow-y-auto custom-scrollbar">
                                                                    {UNITS.map(u => (
                                                                        <button
                                                                            key={u}
                                                                            type="button"
                                                                            onClick={() => {
                                                                                updateItem(idx, "unit", u);
                                                                                setActiveUnitIdx(null);
                                                                            }}
                                                                            className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-surface-highlight text-xs font-bold text-text-secondary hover:text-brand-primary transition-colors"
                                                                        >
                                                                            <span>{u}</span>
                                                                            {item.unit === u && <div className="w-1.5 h-1.5 rounded-full bg-brand-primary" />}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* GST Rate */}
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <div className="relative group/gst">
                                                        <input type="text" inputMode="decimal"
                                                            value={item.gstRate}
                                                            onFocus={() => setActiveGstIdx(idx)}
                                                            onBlur={() => setTimeout(() => setActiveGstIdx(null), 200)}
                                                            onChange={e => {
                                                                const val = e.target.value.replace(/[^0-9.]/g, '');
                                                                if (val === "" || /^\d*\.?\d*$/.test(val)) {
                                                                    updateItem(idx, "gstRate", val === "" ? 0 : Number(val));
                                                                }
                                                            }}
                                                            className="w-full pl-3 pr-8 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary/50 transition-colors text-right"
                                                            placeholder="0" />
                                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-text-tertiary group-hover/gst:text-brand-primary transition-colors">
                                                            <ChevronDown className="w-3.5 h-3.5" />
                                                        </div>

                                                        {activeGstIdx === idx && (
                                                            <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-surface border border-border-base rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                                                                <div className="p-1.5 grid grid-cols-1 gap-1">
                                                                    {GST_RATES.map(r => (
                                                                        <button
                                                                            key={r}
                                                                            type="button"
                                                                            onClick={() => {
                                                                                updateItem(idx, "gstRate", r);
                                                                                setActiveGstIdx(null);
                                                                            }}
                                                                            className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-surface-highlight text-xs font-bold text-text-secondary hover:text-brand-primary transition-colors"
                                                                        >
                                                                            <span>{r}%</span>
                                                                            {Number(item.gstRate) === r && <div className="w-1.5 h-1.5 rounded-full bg-brand-primary" />}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Rate */}
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="number" min="0" step="any" required
                                                        value={item.rate}
                                                        onChange={e => updateItem(idx, "rate", Number(e.target.value))}
                                                        className="w-full px-3 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs text-right font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary/50 transition-colors" />
                                                </td>

                                                {/* Discount % */}
                                                <td className="px-4 py-4 align-top pt-5">
                                                    <input type="number" min="0" max="100" step="any"
                                                        value={item.discountPercent}
                                                        onChange={e => updateItem(idx, "discountPercent", Number(e.target.value))}
                                                        className="w-full px-3 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-xs text-right font-mono font-bold focus:bg-surface focus:outline-none focus:border-brand-primary/50 transition-colors" />
                                                </td>

                                                {/* Taxable */}
                                                <td className="px-4 py-4 align-top pt-7 text-right">
                                                    <span className="text-text-secondary font-mono text-xs font-bold">{fmt(row?.taxable || 0)}</span>
                                                </td>

                                                {/* Tax */}
                                                <td className="px-4 py-4 align-top pt-7 text-right">
                                                    <span className="text-brand-primary font-mono text-xs font-bold">
                                                        {fmt(isInterState ? (row?.igst || 0) : ((row?.cgst || 0) + (row?.sgst || 0)))}
                                                    </span>
                                                </td>

                                                {/* Total */}
                                                <td className="px-4 py-4 align-top pt-7 text-right">
                                                    <span className="text-text-primary font-mono text-sm font-black tracking-tight">{fmt(row?.total || 0)}</span>
                                                </td>

                                                {/* Remove */}
                                                <td className="px-4 py-4 align-top pt-5 text-center">
                                                    <button type="button" onClick={() => removeItem(idx)}
                                                        className="p-2.5 rounded-xl text-text-tertiary hover:text-rose-500 hover:bg-rose-500/10 transition-colors opacity-0 group-hover:opacity-100">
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

                        {/* Add Item */}
                        <div className="p-4 bg-surface-highlight border-t border-border-base">
                            <button type="button" onClick={() => setItems([...items, newItem()])}
                                className="w-full py-4 border-2 border-dashed border-border-base rounded-2xl text-text-tertiary text-xs font-black tracking-widest uppercase hover:bg-surface hover:text-text-primary hover:border-brand-primary/50 transition-all flex items-center justify-center gap-2">
                                <Plus className="w-4 h-4" /> Add Line Item
                            </button>
                        </div>
                    </div>

                    {/* Notes & Terms */}
                    <div className="bg-surface rounded-2xl border border-border-base p-6 grid grid-cols-1 md:grid-cols-2 gap-6 shadow-sm">
                        <div>
                            <label className={lbl}>Notes</label>
                            <textarea rows={4} value={notes} onChange={e => setNotes(e.target.value)}
                                placeholder="Thank you for your business."
                                className={`${inp} resize-none custom-scrollbar`} />
                        </div>
                        <div>
                            <label className={lbl}>Terms & Commercials</label>
                            <textarea rows={4} value={terms} onChange={e => setTerms(e.target.value)}
                                placeholder="Payment due within 15 days."
                                className={`${inp} resize-none custom-scrollbar`} />
                        </div>
                    </div>
                </div>

                {/* ── Right: Sticky Totals ──────────────────────────────────── */}
                <div>
                    <div className="sticky top-6 bg-surface rounded-2xl border border-border-base p-6 space-y-4 shadow-xl">
                        <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-6 pb-4 border-b border-border-base">Summary</h2>

                        <TotalsRow label="Subtotal" value={`Rs. ${fmt(calc.subtotal)}`} />

                        {/* Global discount */}
                        <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-text-secondary">Discount %</span>
                            <div className="relative">
                                <input type="number" min="0" max="100" step="any"
                                    value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))}
                                    className="w-24 pl-3 pr-8 py-2 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm tracking-widest text-right font-mono font-black focus:outline-none focus:border-brand-primary focus:bg-surface transition-colors" />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-text-tertiary font-bold">%</span>
                            </div>
                        </div>

                        {calc.discAmount > 0 && (
                            <TotalsRow label="Discount Amount" value={`-Rs. ${fmt(calc.discAmount)}`} cls="text-emerald-500" />
                        )}

                        <div className="border-t border-border-base pt-4">
                            <TotalsRow label="Taxable Amount" value={`Rs. ${fmt(calc.taxableNet)}`} bold />
                        </div>

                        {calc.taxTotal > 0 && (
                            <div className="bg-surface-highlight rounded-xl border border-border-base p-4 space-y-2.5">
                                <div className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mb-1">Tax Split</div>
                                {isInterState ? (
                                    <TotalsRow label="IGST (Total)" value={`Rs. ${fmt(calc.igstTotal)}`} cls="text-purple-500" />
                                ) : (
                                    <>
                                        <TotalsRow label="CGST (Central)" value={`Rs. ${fmt(calc.cgstTotal)}`} cls="text-brand-primary" />
                                        <TotalsRow label="SGST (State)" value={`Rs. ${fmt(calc.sgstTotal)}`} cls="text-brand-primary" />
                                    </>
                                )}
                                <div className="border-t border-border-base pt-2.5 mt-2">
                                    <TotalsRow label="Total Taxable" value={`Rs. ${fmt(calc.taxableNet)}`} />
                                    <TotalsRow label="Total GST" value={`Rs. ${fmt(calc.taxTotal)}`} bold />
                                </div>
                            </div>
                        )}

                        {calc.roundOff !== 0 && (
                            <TotalsRow label="Round Off" value={`Rs. ${fmt(calc.roundOff)}`} cls="text-text-tertiary text-xs" />
                        )}

                        {/* Grand Total */}
                        <div className="border-t border-border-base pt-6 pb-2">
                            <div className="text-[10px] text-text-tertiary font-black uppercase tracking-widest mb-2 text-center">Grand Total</div>
                            <div className="text-4xl font-black text-text-primary font-mono tracking-tighter text-center">Rs. {calc.grand.toLocaleString("en-IN")}</div>
                        </div>

                        <button type="submit" disabled={submitting}
                            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-brand-primary text-white font-black text-xs uppercase tracking-widest hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)] mt-6">
                            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5 relative -top-[1px]" />}
                            Create Invoice
                        </button>
                    </div>
                </div>
            </div>
        </form>
    );
}

function TotalsRow({ label, value, bold, cls = "" }: { label: string; value: string; bold?: boolean; cls?: string }) {
    return (
        <div className="flex items-center justify-between">
            <span className={`text-sm tracking-wide ${bold ? "text-text-primary font-black" : "text-text-secondary font-bold"}`}>{label}</span>
            <span className={`font-mono text-sm tracking-tight ${bold ? "text-text-primary font-black" : "text-text-primary font-bold"} ${cls}`}>{value}</span>
        </div>
    );
}
