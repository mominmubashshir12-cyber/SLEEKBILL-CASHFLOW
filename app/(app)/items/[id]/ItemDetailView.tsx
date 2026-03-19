"use client";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/hooks/useSafeRouter";;
import { fetchProduct, adjustStock, Product, StockMovement } from "../../../lib/api";
import { ArrowLeft, Package, History, TrendingUp, TrendingDown, Edit2 } from "lucide-react";

export default function ItemDetailView({ id: idProp }: { id: string }) {
    const router = useRouter();
    const id = Number(idProp);

    const [product, setProduct] = useState<(Product & { stockMovements: StockMovement[] }) | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Stock Adjustment State
    const [showAdjustModal, setShowAdjustModal] = useState(false);
    const [adjustType, setAdjustType] = useState<'IN' | 'OUT'>('IN');
    const [adjustQty, setAdjustQty] = useState(1);
    const [adjustNote, setAdjustNote] = useState("");
    const [adjusting, setAdjusting] = useState(false);

    useEffect(() => {
        loadProduct();
    }, [id]);

    const loadProduct = async () => {
        try {
            setLoading(true);
            const data = await fetchProduct(id);
            setProduct(data);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleAdjustStock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (adjustQty <= 0) return;

        setAdjusting(true);
        try {
            await adjustStock(id, { quantity: adjustQty, type: adjustType, note: adjustNote });
            await loadProduct(); // reload to get new stock & history
            setShowAdjustModal(false);
            setAdjustQty(1);
            setAdjustNote("");
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setAdjusting(false);
        }
    };

    if (loading) return <div className="p-12 flex justify-center"><div className="w-10 h-10 rounded-full border-4 border-brand-primary/30 border-t-brand-primary animate-spin" /></div>;
    if (error || !product) return <div className="p-6 text-rose-500 font-bold">{error || "Product not found"}</div>;

    return (
        <div className="p-6 max-w-5xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="p-2 hover:bg-surface-highlight rounded-xl transition-colors">
                        <ArrowLeft className="w-5 h-5 text-text-secondary" />
                    </button>
                    <div className="p-3 bg-brand-primary/10 rounded-xl">
                        <Package className="w-6 h-6 text-brand-primary" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-text-primary">{product.name}</h1>
                        <p className="text-sm text-text-secondary">SKU: {product.sku || "N/A"}</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface-highlight hover:bg-surface-hover transition-colors text-text-secondary font-bold text-xs uppercase tracking-widest border border-border-base">
                        <Edit2 className="w-4 h-4" />
                        Edit Details
                    </button>
                    <button
                        onClick={() => setShowAdjustModal(true)}
                        className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-primary text-white font-black text-xs uppercase tracking-widest hover:opacity-90 transition-opacity shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                    >
                        Adjust Stock
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Left Column: Details */}
                <div className="md:col-span-1 space-y-6">
                    <div className="bg-surface rounded-2xl p-6 border border-border-base space-y-4">
                        <h3 className="font-bold text-text-primary mb-2">Item Details</h3>

                        <div className="space-y-3 text-sm">
                            <div className="flex justify-between">
                                <span className="text-text-tertiary">Description</span>
                                <span className="text-text-primary text-right max-w-[150px] truncate" title={product.description || ""}>{product.description || "-"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-text-tertiary">Unit</span>
                                <span className="text-text-primary">{product.unit || "-"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-text-tertiary">HSN Code</span>
                                <span className="text-text-primary">{product.hsnCode || "-"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-text-tertiary">GST Rate</span>
                                <span className="text-text-primary">{product.gstRate}%</span>
                            </div>
                            <div className="w-full h-px bg-border-base my-2" />
                            <div className="flex justify-between font-mono">
                                <span className="text-text-tertiary font-sans">Purchase Price</span>
                                <span className="text-text-primary">Rs. {product.purchasePrice.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between font-mono">
                                <span className="text-text-tertiary font-sans">Selling Price</span>
                                <span className="text-text-primary font-bold text-emerald-500">Rs. {product.sellingPrice.toFixed(2)}</span>
                            </div>
                        </div>
                    </div>

                    {/* Stock Widget */}
                    <div className="bg-surface rounded-2xl p-6 border border-border-base relative overflow-hidden shadow-sm">
                        <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                            <Package className="w-32 h-32 text-brand-primary" />
                        </div>
                        <h3 className="font-bold text-text-primary mb-1">Current Stock</h3>
                        <div className="flex items-baseline gap-2 mb-4">
                            <span className={`text-4xl font-black tracking-tight ${product.currentStock <= product.lowStockAlert ? 'text-rose-500' : 'text-text-primary'}`}>
                                {product.currentStock}
                            </span>
                            <span className="text-text-tertiary font-bold tracking-widest uppercase text-xs">{product.unit || 'units'}</span>
                        </div>
                        {product.currentStock <= product.lowStockAlert && (
                            <div className="text-[10px] font-black tracking-widest uppercase text-rose-500 bg-rose-500/10 px-3 py-2 rounded-lg inline-block border border-rose-500/20">
                                Low stock alert! (Threshold: {product.lowStockAlert})
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column: History */}
                <div className="md:col-span-2">
                    <div className="bg-surface rounded-2xl p-6 border border-border-base h-full flex flex-col">
                        <div className="flex items-center gap-2 mb-6">
                            <History className="w-5 h-5 text-text-tertiary" />
                            <h3 className="font-bold text-text-primary">Stock Movement History</h3>
                        </div>

                        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                            {product.stockMovements.length === 0 ? (
                                <div className="text-center py-12 text-text-tertiary font-bold">No stock history available.</div>
                            ) : (
                                <div className="space-y-4">
                                    {product.stockMovements.map((mov) => (
                                        <div key={mov.id} className="flex justify-between items-center p-4 rounded-xl bg-surface-highlight border border-border-base transition-colors hover:bg-surface-hover">
                                            <div className="flex items-center gap-4">
                                                <div className={`p-3 rounded-xl ${mov.type === 'IN' ? 'bg-emerald-500/10 text-emerald-500' :
                                                    mov.type === 'OUT' ? 'bg-rose-500/10 text-rose-500' :
                                                        'bg-brand-primary/10 text-brand-primary'
                                                    }`}>
                                                    {mov.type === 'IN' ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                                                </div>
                                                <div>
                                                    <div className="text-sm font-bold text-text-primary">{mov.type} {mov.reference && <span className="text-text-tertiary font-medium ml-2">Ref: {mov.reference}</span>}</div>
                                                    <div className="text-xs text-text-tertiary mt-1 font-medium">{new Date(mov.createdAt).toLocaleString()}</div>
                                                    {mov.note && <div className="text-xs text-text-secondary mt-1.5">{mov.note}</div>}
                                                </div>
                                            </div>
                                            <div className={`text-lg font-mono font-black ${mov.type === 'IN' ? 'text-emerald-500' : mov.type === 'OUT' ? 'text-rose-500' : 'text-brand-primary'}`}>
                                                {mov.type === 'IN' ? '+' : mov.type === 'OUT' ? '-' : ''}{mov.quantity}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Adjust Modal */}
            {showAdjustModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
                    <div className="bg-surface w-full max-w-sm rounded-[2rem] border border-border-base p-8 animate-in zoom-in-95 duration-200 shadow-2xl">
                        <h3 className="text-2xl font-black text-text-primary mb-6 tracking-tight">Adjust Stock</h3>

                        <form onSubmit={handleAdjustStock} className="space-y-6">
                            <div className="flex gap-2 p-1.5 bg-surface-highlight border border-border-base rounded-xl">
                                <button
                                    type="button"
                                    onClick={() => setAdjustType('IN')}
                                    className={`flex-1 py-2.5 text-xs uppercase tracking-widest font-black rounded-lg transition-all ${adjustType === 'IN' ? 'bg-emerald-500/10 text-emerald-500 shadow-sm border border-emerald-500/20' : 'text-text-tertiary hover:text-text-secondary border border-transparent'}`}
                                >
                                    Stock In (+)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAdjustType('OUT')}
                                    className={`flex-1 py-2.5 text-xs uppercase tracking-widest font-black rounded-lg transition-all ${adjustType === 'OUT' ? 'bg-rose-500/10 text-rose-500 shadow-sm border border-rose-500/20' : 'text-text-tertiary hover:text-text-secondary border border-transparent'}`}
                                >
                                    Stock Out (-)
                                </button>
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-2 pl-1">Quantity *</label>
                                <input
                                    type="number"
                                    min="1"
                                    value={adjustQty}
                                    onChange={(e) => setAdjustQty(Number(e.target.value))}
                                    className="w-full bg-surface-highlight border border-border-base rounded-xl px-4 py-3 text-text-primary font-mono font-black text-2xl text-center focus:outline-none focus:border-brand-primary focus:bg-surface transition-colors"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-2 pl-1">Note (Optional)</label>
                                <input
                                    type="text"
                                    placeholder="Reason for adjustment..."
                                    value={adjustNote}
                                    onChange={(e) => setAdjustNote(e.target.value)}
                                    className="w-full bg-surface-highlight border border-border-base rounded-xl px-4 py-3 text-text-primary text-sm focus:outline-none focus:border-brand-primary focus:bg-surface transition-colors"
                                />
                            </div>

                            <div className="flex gap-3 pt-6 border-t border-border-base">
                                <button
                                    type="button"
                                    onClick={() => setShowAdjustModal(false)}
                                    className="flex-1 py-3 px-4 rounded-xl text-text-secondary font-bold text-xs uppercase tracking-widest border border-border-base hover:bg-surface-highlight transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={adjusting}
                                    className="flex-[1.5] py-3 px-4 rounded-xl bg-brand-primary text-white font-black text-xs uppercase tracking-widest hover:opacity-90 transition-opacity disabled:opacity-50 shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                                >
                                    {adjusting ? "Saving..." : "Confirm"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
