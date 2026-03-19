"use client";
import { toast } from "sonner";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import {
    Package, Plus, Search, AlertTriangle, Edit,
    X, ArrowUpCircle, ArrowDownCircle, Loader2, BarChart2
} from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Product {
    id: number;
    name: string;
    sku?: string;
    description?: string;
    hsnCode?: string;
    unit?: string;
    purchasePrice: number;
    sellingPrice: number;
    gstRate: number;
    currentStock: number;
    openingStock: number;
    lowStockAlert: number;
    isActive: boolean;
    type?: string; // PRODUCT | SERVICE
}

const UNITS = ["Piece", "Meter", "Numbers", "Box", "Sets", "Bundle", "Kilogram", "Pair", "Litre", "Dozen"];
const GST_RATES = [0, 5, 12, 18, 28];

const emptyForm = {
    name: "", sku: "", description: "", unit: "Piece",
    purchasePrice: 0, sellingPrice: 0, hsnCode: "",
    gstRate: 18, openingStock: 0, lowStockAlert: 0,
};

const inp = "w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm focus:bg-surface focus:outline-none focus:border-brand-primary transition-colors";
const lbl = "block text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-1.5 pl-1";
const fmt2 = (n: number) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type StockFilter = "ALL" | "LOW" | "OUT" | "PRODUCTS" | "SERVICES";

export default function ItemsPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [stockFilter, setFilter] = useState<StockFilter>("ALL");

    // Add/edit modal
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<Product | null>(null);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);

    // Stock adjustment modal
    const [adjustProd, setAdjustProd] = useState<Product | null>(null);
    const [adjType, setAdjType] = useState<"IN" | "OUT">("IN");
    const [adjQty, setAdjQty] = useState(1);
    const [adjNote, setAdjNote] = useState("");
    const [adjSaving, setAdjSaving] = useState(false);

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
            const res = await fetch(`${API}/products?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setProducts(Array.isArray(data) ? data : []);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    // ── Metrics ──
    const metrics = useMemo(() => {
        const active = products.filter(p => p.isActive);
        const stockVal = active.reduce((s, p) => s + p.currentStock * p.sellingPrice, 0);
        const lowStock = active.filter(p => p.lowStockAlert > 0 && p.currentStock <= p.lowStockAlert && p.currentStock > 0).length;
        const outStock = active.filter(p => p.currentStock <= 0).length;
        return { total: active.length, stockVal, lowStock, outStock };
    }, [products]);

    // ── Filtered list ──
    const filtered = useMemo(() => {
        return products.filter(p => {
            if (!p.isActive) return false;
            // Stock filter
            if (stockFilter === "LOW") return p.lowStockAlert > 0 && p.currentStock <= p.lowStockAlert && p.currentStock > 0;
            if (stockFilter === "OUT") return p.currentStock <= 0;
            if (stockFilter === "PRODUCTS") return p.type !== "SERVICE";
            if (stockFilter === "SERVICES") return p.type === "SERVICE";
            // Search
            if (search) {
                const s = search.toLowerCase();
                return p.name.toLowerCase().includes(s)
                    || (p.sku || "").toLowerCase().includes(s)
                    || (p.hsnCode || "").toLowerCase().includes(s);
            }
            return true;
        }).filter(p => {
            if (!search) return true;
            const s = search.toLowerCase();
            return p.name.toLowerCase().includes(s)
                || (p.sku || "").toLowerCase().includes(s)
                || (p.hsnCode || "").toLowerCase().includes(s);
        });
    }, [products, stockFilter, search]);

    // ── Stock indicator ──
    function stockClass(p: Product) {
        if (p.currentStock <= 0) return "text-rose-500 bg-rose-500/10 border border-rose-500/20";
        if (p.lowStockAlert > 0 && p.currentStock <= p.lowStockAlert) return "text-amber-500 bg-amber-500/10 border border-amber-500/20";
        return "text-emerald-500 bg-emerald-500/10 border border-emerald-500/20";
    }
    function isLowStockRow(p: Product) {
        return p.lowStockAlert > 0 && p.currentStock <= p.lowStockAlert;
    }

    // ── Add / Edit submit ──
    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setSaving(true);
        try {
            const url = editing ? `${API}/products/${editing.id}` : `${API}/products`;
            const method = editing ? "PUT" : "POST";
            const res = await fetch(url, {
                method, headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, firmId: currentFirm?.id }),
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || "Failed to save product");
            }
            setShowForm(false); setEditing(null); setForm(emptyForm);
            load();
        } catch (e: any) { toast.error(e.message); }
        finally { setSaving(false); }
    }

    function startEdit(p: Product) {
        setEditing(p);
        setForm({
            name: p.name, sku: p.sku || "", description: p.description || "",
            unit: p.unit || "Piece", purchasePrice: p.purchasePrice,
            sellingPrice: p.sellingPrice, hsnCode: p.hsnCode || "",
            gstRate: p.gstRate, openingStock: p.openingStock, lowStockAlert: p.lowStockAlert,
        });
        setShowForm(true);
    }

    // ── Stock adjustment submit ──
    async function handleAdjust(e: React.FormEvent) {
        e.preventDefault();
        if (!adjustProd) return;
        setAdjSaving(true);
        try {
            const res = await fetch(`${API}/products/${adjustProd.id}/adjust-stock`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type: adjType, quantity: Number(adjQty), note: adjNote }),
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || "Failed to adjust stock");
            }
            setAdjustProd(null); setAdjQty(1); setAdjNote("");
            load();
        } catch (e: any) { toast.error(e.message); }
        finally { setAdjSaving(false); }
    }

    return (
        <div className="space-y-6">

            {/* ── Header ─────────────────────────────────────────────────── */}
            <div className="flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-black tracking-tight text-text-primary">INVENTORY MATRIX</h1>
                    <p className="text-xs font-bold tracking-widest text-text-tertiary mt-1 uppercase">Stock Operations • Real-time</p>
                </div>
                <button
                    onClick={() => { setEditing(null); setForm(emptyForm); setShowForm(true); }}
                    className="flex items-center gap-2 bg-brand-primary text-white px-5 py-2.5 rounded-xl text-sm font-black tracking-widest uppercase hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                >
                    <Plus className="w-4 h-4" /> Add Item
                </button>
            </div>

            {/* ── Metric Cards ───────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-surface rounded-2xl border border-border-base p-5">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase">Total Items</span>
                        <Package className="w-4 h-4 text-text-tertiary opacity-60" />
                    </div>
                    <div className="text-2xl font-black text-text-primary">{metrics.total}</div>
                </div>

                <div className="bg-surface rounded-2xl border border-border-base p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase">Stock Value</span>
                        <BarChart2 className="w-4 h-4 text-brand-primary opacity-60" />
                    </div>
                    <div className="text-2xl font-black text-brand-primary">
                        ₹{metrics.stockVal.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </div>
                </div>

                <div className="bg-surface-highlight rounded-2xl border border-amber-500/30 p-5 shadow-inner">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold tracking-widest text-amber-500 uppercase">Low Stock</span>
                        <div className="flex items-center gap-1.5">
                            {metrics.lowStock > 0 && (
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                                </span>
                            )}
                            <AlertTriangle className="w-4 h-4 text-amber-500 opacity-60" />
                        </div>
                    </div>
                    <div className={`text-2xl font-black tracking-tight ${metrics.lowStock > 0 ? "text-amber-500" : "text-text-tertiary"}`}>
                        {metrics.lowStock}
                    </div>
                </div>

                <div className="bg-surface-highlight rounded-2xl border border-rose-500/30 p-5 shadow-inner">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold tracking-widest text-rose-500 uppercase">Out of Stock</span>
                        <div className="flex items-center gap-1.5">
                            {metrics.outStock > 0 && (
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                                </span>
                            )}
                            <Package className="w-4 h-4 text-rose-500 opacity-60" />
                        </div>
                    </div>
                    <div className={`text-2xl font-black tracking-tight ${metrics.outStock > 0 ? "text-rose-500" : "text-text-tertiary"}`}>
                        {metrics.outStock}
                    </div>
                </div>
            </div>

            {/* ── Filter Bar ─────────────────────────────────────────────── */}
            <div className="flex items-center gap-3 flex-wrap">
                <div className="flex bg-surface rounded-xl border border-border-base p-1.5 gap-1 overflow-x-auto hide-scroll-indicator">
                    {([
                        { key: "ALL", label: "All" },
                        { key: "LOW", label: "Low Stock" },
                        { key: "OUT", label: "Out of Stock" },
                        { key: "PRODUCTS", label: "Products" },
                        { key: "SERVICES", label: "Services" },
                    ] as { key: StockFilter; label: string }[]).map(f => (
                        <button key={f.key} onClick={() => setFilter(f.key)}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${stockFilter === f.key ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface-highlight hover:text-text-primary"
                                }`}
                        >
                            {f.label}
                            {f.key === "LOW" && metrics.lowStock > 0 && (
                                <span className="ml-2 px-1.5 py-0.5 bg-amber-500/20 text-amber-500 rounded-full text-[10px] font-black">{metrics.lowStock}</span>
                            )}
                            {f.key === "OUT" && metrics.outStock > 0 && (
                                <span className="ml-2 px-1.5 py-0.5 bg-rose-500/20 text-rose-500 rounded-full text-[10px] font-black">{metrics.outStock}</span>
                            )}
                        </button>
                    ))}
                </div>

                <div className="relative flex-1 min-w-48">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search name, SKU, HSN..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:bg-surface focus:outline-none focus:border-brand-primary transition-colors" />
                </div>

                <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface-highlight px-3 py-1.5 rounded-full border border-border-base">{filtered.length} item{filtered.length !== 1 ? "s" : ""}</span>
            </div>

            {/* ── Table ──────────────────────────────────────────────────── */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight border-b border-border-base">
                            {["Product Name", "SKU", "HSN", "Unit", "Purchase (₹)", "Selling (₹)", "Stock", "GST%", ""].map((h, i) => (
                                <th key={i} className={`text-[10px] font-black tracking-widest text-text-tertiary uppercase px-5 py-4 ${i >= 4 && i <= 6 ? "text-right" : "text-left"
                                    }`}>{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={9} className="text-center py-20">
                                    <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin mx-auto" />
                                </td>
                            </tr>
                        ) : filtered.map(p => (
                            <tr key={p.id}
                                onClick={() => router.push(`/items/${p.id}`)}
                                className={`border-b border-border-base hover:bg-surface-hover cursor-pointer transition-colors group ${isLowStockRow(p) ? "border-l-4 border-l-amber-500" : ""
                                    } ${p.currentStock <= 0 ? "border-l-4 border-l-rose-500" : "border-l-4 border-l-transparent"}`}
                            >
                                <td className="px-5 py-4">
                                    <div className="font-bold text-text-primary text-sm">{p.name}</div>
                                    {p.description && <div className="text-[11px] font-medium text-text-tertiary truncate max-w-[220px] mt-0.5">{p.description}</div>}
                                </td>
                                <td className="px-5 py-4 text-text-secondary font-mono text-xs font-bold">{p.sku || "—"}</td>
                                <td className="px-5 py-4 text-text-secondary font-mono text-xs font-bold">{p.hsnCode || "—"}</td>
                                <td className="px-5 py-4">
                                    <span className="px-2 py-1 rounded bg-surface border border-border-base text-[10px] font-black tracking-widest text-text-secondary uppercase">{p.unit || "N/A"}</span>
                                </td>
                                <td className="px-5 py-4 text-right text-text-tertiary font-mono text-sm font-medium">₹{fmt2(p.purchasePrice)}</td>
                                <td className="px-5 py-4 text-right text-brand-primary font-mono font-black text-base">₹{fmt2(p.sellingPrice)}</td>
                                <td className="px-5 py-4 text-right">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded textxs font-black tracking-widest ${stockClass(p)}`}>
                                        {p.currentStock}
                                    </span>
                                    {p.lowStockAlert > 0 && (
                                        <div className="text-[9px] font-bold text-amber-500/70 text-right mt-1 uppercase tracking-widest">min {p.lowStockAlert}</div>
                                    )}
                                </td>
                                <td className="px-5 py-4 text-center">
                                    <span className="text-[10px] font-black tracking-widest text-text-tertiary bg-surface border border-border-base px-2 py-1 rounded-full">{p.gstRate}%</span>
                                </td>
                                <td className="pl-2 pr-5 py-4 w-28" onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                                        <button
                                            onClick={() => { setAdjustProd(p); setAdjType("IN"); setAdjQty(1); setAdjNote(""); }}
                                            className="p-2 rounded-xl border border-brand-primary/30 bg-brand-primary/10 text-brand-primary hover:bg-brand-primary hover:text-white transition-colors"
                                            title="Adjust Stock"
                                        >
                                            <ArrowUpCircle className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => startEdit(p)}
                                            className="p-2 rounded-xl border border-border-base bg-surface-highlight text-text-tertiary hover:bg-surface-hover hover:text-text-primary transition-colors"
                                            title="Edit"
                                        >
                                            <Edit className="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {!loading && filtered.length === 0 && (
                    <div className="text-center py-24 text-text-tertiary">
                        <Package className="w-12 h-12 mx-auto mb-4 opacity-20" />
                        <p className="font-bold">{search || stockFilter !== "ALL" ? "No items match your filters." : "No items yet. Add your first product!"}</p>
                    </div>
                )}
            </div>

            {/* ══════════════════════════════════════════════════════════════
          ADD / EDIT MODAL
      ══════════════════════════════════════════════════════════════ */}
            {showForm && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto animate-in fade-in"
                    onClick={() => setShowForm(false)}>
                    <form
                        className="bg-surface rounded-[2rem] border border-border-base p-8 w-full max-w-2xl my-8 space-y-6 shadow-2xl"
                        onClick={e => e.stopPropagation()}
                        onSubmit={handleSubmit}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-2xl font-black text-text-primary tracking-tight">{editing ? "Edit" : "Add"} Item</h2>
                            <button type="button" onClick={() => setShowForm(false)} className="p-2 hover:bg-surface-highlight text-text-tertiary hover:text-text-primary rounded-full transition-colors">
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Name */}
                        <div>
                            <label className={lbl}>Item Name *</label>
                            <input required placeholder="Product or service name" value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })} className={inp} />
                        </div>

                        {/* SKU + Unit */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className={lbl}>SKU / Code</label>
                                <input placeholder="e.g. ITM-001" value={form.sku}
                                    onChange={e => setForm({ ...form, sku: e.target.value })} className={`${inp} font-mono`} />
                            </div>
                            <div>
                                <label className={lbl}>Unit</label>
                                <select value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} className={inp}>
                                    {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                </select>
                            </div>
                        </div>

                        {/* Description */}
                        <div>
                            <label className={lbl}>Description</label>
                            <input placeholder="Optional details" value={form.description}
                                onChange={e => setForm({ ...form, description: e.target.value })} className={inp} />
                        </div>

                        {/* Prices */}
                        <div className="grid grid-cols-2 gap-4 p-5 bg-surface-highlight rounded-2xl border border-border-base shadow-inner">
                            <div>
                                <label className={lbl}>Purchase Price (₹)</label>
                                <input type="number" min="0" step="any" value={form.purchasePrice}
                                    onChange={e => setForm({ ...form, purchasePrice: Number(e.target.value) })}
                                    className={`${inp} font-mono text-xl font-bold`} />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold tracking-widest text-brand-primary uppercase mb-1.5 pl-1">Selling Price (₹) *</label>
                                <input type="number" min="0" step="any" required value={form.sellingPrice}
                                    onChange={e => setForm({ ...form, sellingPrice: Number(e.target.value) })}
                                    className="w-full px-4 py-3 rounded-xl border border-brand-primary/40 bg-brand-primary/10 text-brand-primary text-2xl font-mono font-black focus:outline-none focus:border-brand-primary focus:bg-brand-primary/20 transition-colors" />
                            </div>
                        </div>

                        {/* HSN + GST */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className={lbl}>HSN / SAC Code</label>
                                <input placeholder="Tax classification code" value={form.hsnCode}
                                    onChange={e => setForm({ ...form, hsnCode: e.target.value })} className={`${inp} font-mono`} />
                            </div>
                            <div>
                                <label className={lbl}>GST Rate</label>
                                <select value={form.gstRate} onChange={e => setForm({ ...form, gstRate: Number(e.target.value) })} className={inp}>
                                    <option value={0}>0% — Exempt</option>
                                    <option value={5}>5%</option>
                                    <option value={12}>12%</option>
                                    <option value={18}>18% — Standard</option>
                                    <option value={28}>28%</option>
                                </select>
                            </div>
                        </div>

                        {/* Stock fields */}
                        <div className="grid grid-cols-2 gap-4 border-t border-border-base pt-6 mt-6">
                            <div>
                                <label className={lbl}>Opening Stock</label>
                                <input type="number" min="0" step="any" value={form.openingStock}
                                    onChange={e => setForm({ ...form, openingStock: Number(e.target.value) })} className={`${inp} font-mono font-bold`} />
                                {editing && <p className="text-[10px] font-bold text-amber-500 mt-2 tracking-widest uppercase">Use "Adjust Stock" to change current stock levels</p>}
                            </div>
                            <div>
                                <label className={lbl}>Low Stock Alert Level</label>
                                <input type="number" min="0" step="any" placeholder="0 to disable" value={form.lowStockAlert}
                                    onChange={e => setForm({ ...form, lowStockAlert: Number(e.target.value) })} className={`${inp} font-mono font-bold`} />
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 pt-6 border-t border-border-base mt-8">
                            <button type="button" onClick={() => setShowForm(false)}
                                className="px-6 py-3 rounded-xl border border-border-base text-text-secondary font-bold text-xs uppercase tracking-widest hover:bg-surface-highlight transition-colors">
                                Cancel
                            </button>
                            <button type="submit" disabled={saving}
                                className="flex items-center gap-2 px-8 py-3 rounded-xl bg-brand-primary text-white text-xs uppercase tracking-widest font-black hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]">
                                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                                {editing ? "Save Changes" : "Create Item"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════
          STOCK ADJUSTMENT MODAL
      ══════════════════════════════════════════════════════════════ */}
            {adjustProd && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in"
                    onClick={() => setAdjustProd(null)}>
                    <form
                        className="bg-surface rounded-[2rem] border border-border-base p-8 w-full max-w-sm space-y-6 shadow-2xl"
                        onClick={e => e.stopPropagation()}
                        onSubmit={handleAdjust}
                    >
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-black text-text-primary tracking-tight">Adjust Stock</h2>
                            <button type="button" onClick={() => setAdjustProd(null)} className="p-2 hover:bg-surface-highlight text-text-tertiary hover:text-text-primary rounded-full transition-colors">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Product info */}
                        <div className="bg-surface-highlight rounded-2xl border border-border-base p-4">
                            <p className="text-text-primary font-bold">{adjustProd.name}</p>
                            <div className="flex items-center gap-4 mt-2">
                                {adjustProd.sku && <span className="text-[10px] bg-surface px-2 py-1 rounded text-text-secondary font-mono tracking-widest">{adjustProd.sku}</span>}
                                <span className="text-xs font-bold text-text-tertiary uppercase tracking-widest">
                                    Stock: <span className={`font-black ml-1 ${adjustProd.currentStock <= 0 ? "text-rose-500" : "text-brand-primary"}`}>
                                        {adjustProd.currentStock} {adjustProd.unit || ""}
                                    </span>
                                </span>
                            </div>
                        </div>

                        {/* In / Out toggle */}
                        <div>
                            <label className={lbl}>Adjustment Type</label>
                            <div className="grid grid-cols-2 gap-3 mt-2">
                                <button type="button" onClick={() => setAdjType("IN")}
                                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-xs font-black uppercase tracking-widest transition-all ${adjType === "IN"
                                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-500"
                                        : "border-border-base bg-surface text-text-tertiary hover:border-text-secondary"
                                        }`}>
                                    <ArrowUpCircle className="w-4 h-4" /> Stock In
                                </button>
                                <button type="button" onClick={() => setAdjType("OUT")}
                                    className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-xs font-black uppercase tracking-widest transition-all ${adjType === "OUT"
                                        ? "bg-rose-500/10 border-rose-500 text-rose-500"
                                        : "border-border-base bg-surface text-text-tertiary hover:border-text-secondary"
                                        }`}>
                                    <ArrowDownCircle className="w-4 h-4" /> Stock Out
                                </button>
                            </div>
                        </div>

                        {/* Quantity */}
                        <div>
                            <label className={lbl}>Quantity *</label>
                            <input type="number" required min="1" step="any" value={adjQty}
                                onChange={e => setAdjQty(Number(e.target.value))}
                                className={`${inp} text-3xl font-mono font-black text-center py-4`} />
                            {adjType === "OUT" && adjustProd.currentStock > 0 && (
                                <p className="text-[10px] font-bold text-text-tertiary mt-2 uppercase tracking-widest text-center">
                                    After adjustment: <span className="text-text-primary text-xs">{Math.max(0, adjustProd.currentStock - adjQty)}</span> {adjustProd.unit || "units"}
                                </p>
                            )}
                            {adjType === "IN" && (
                                <p className="text-[10px] font-bold text-text-tertiary mt-2 uppercase tracking-widest text-center">
                                    After adjustment: <span className="text-text-primary text-xs">{adjustProd.currentStock + adjQty}</span> {adjustProd.unit || "units"}
                                </p>
                            )}
                        </div>

                        {/* Note */}
                        <div>
                            <label className={lbl}>Reason / Note</label>
                            <textarea rows={2} value={adjNote} onChange={e => setAdjNote(e.target.value)}
                                placeholder="e.g. Purchase from supplier, Damaged goods..."
                                className={`${inp} resize-none`} />
                        </div>

                        <div className="flex gap-3 pt-4 border-t border-border-base mt-6">
                            <button type="button" onClick={() => setAdjustProd(null)}
                                className="flex-1 py-3 rounded-xl border border-border-base text-text-secondary text-xs uppercase tracking-widest font-bold hover:bg-surface-highlight transition-colors">
                                Cancel
                            </button>
                            <button type="submit" disabled={adjSaving}
                                className={`flex-[2] flex items-center justify-center gap-2 py-3 rounded-xl text-white text-xs uppercase tracking-widest font-black transition-colors disabled:opacity-50 ${adjType === "IN" ? "bg-emerald-600 hover:bg-emerald-500 shadow-[0_8px_20px_rgba(5,150,105,0.3)]" : "bg-rose-600 hover:bg-rose-500 shadow-[0_8px_20px_rgba(225,29,72,0.3)]"
                                    }`}>
                                {adjSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                                    adjType === "IN" ? <ArrowUpCircle className="w-4 h-4" /> : <ArrowDownCircle className="w-4 h-4" />
                                )}
                                {adjType === "IN" ? "Add Stock" : "Remove Stock"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
