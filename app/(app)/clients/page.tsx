"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { Building2, Users, Truck, Search, Plus, X, FileText, IndianRupee, Edit, Eye } from "lucide-react";
import { toast } from "sonner";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

interface Client {
    id: number;
    personId?: number;
    person?: { id: number; name: string };
    companyName?: string;
    gstin?: string;
    pan?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    type: string;
    billingType: string;
    isActive: boolean;
    _count?: { invoices: number; purchaseBills: number };
}

const emptyForm = {
    name: "", companyName: "", gstin: "", pan: "", email: "", phone: "",
    address: "", city: "", state: "", pincode: "", type: "CUSTOMER", billingType: "GST",
};

export default function ClientsPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("ALL");
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<Client | null>(null);
    const [form, setForm] = useState(emptyForm);
    const [invoiceTotals, setInvoiceTotals] = useState<Record<number, { total: number; outstanding: number }>>({});

    useEffect(() => {
        if (currentFirm) {
            loadClients();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [currentFirm, isFirmsLoading]);

    async function loadClients() {
        try {
            setLoading(true);
            const res = await fetch(`${API}/clients?firmId=${currentFirm?.id}`);
            const data = await res.json();
            setClients(Array.isArray(data) ? data : []);

            // Load invoice totals for outstanding calculation
            try {
                const invRes = await fetch(`${API}/invoices?firmId=${currentFirm?.id}`);
                const invoices = await invRes.json();
                const totals: Record<number, { total: number; outstanding: number }> = {};
                if (Array.isArray(invoices)) {
                    invoices.forEach((inv: any) => {
                        if (!totals[inv.clientId]) totals[inv.clientId] = { total: 0, outstanding: 0 };
                        totals[inv.clientId].total += inv.grandTotal || 0;
                        totals[inv.clientId].outstanding += inv.balanceDue || 0;
                    });
                }
                setInvoiceTotals(totals);
            } catch (e) { console.error("Failed to load invoice totals", e); }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }

    const filtered = useMemo(() => {
        return clients.filter(c => {
            if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
            if (search) {
                const s = search.toLowerCase();
                const name = (c.person?.name || c.companyName || "").toLowerCase();
                const gstin = (c.gstin || "").toLowerCase();
                const phone = (c.phone || "").toLowerCase();
                return name.includes(s) || gstin.includes(s) || phone.includes(s);
            }
            return true;
        });
    }, [clients, typeFilter, search]);

    const metrics = useMemo(() => {
        const customers = clients.filter(c => c.type === "CUSTOMER").length;
        const vendors = clients.filter(c => c.type === "VENDOR").length;
        const totalOutstanding = Object.values(invoiceTotals).reduce((s, t) => s + t.outstanding, 0);
        return { total: clients.length, customers, vendors, totalOutstanding };
    }, [clients, invoiceTotals]);

    async function handleSubmit() {
        try {
            const url = editing ? `${API}/clients/${editing.id}` : `${API}/clients`;
            const method = editing ? "PUT" : "POST";
            const res = await fetch(url, {
                method, headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, firmId: currentFirm?.id }),
            });
            if (!res.ok) throw new Error("Failed to save client");
            setShowModal(false);
            setEditing(null);
            setForm(emptyForm);
            loadClients();
        } catch (err: any) { toast.error(err.message); }
    }

    function startEdit(client: Client) {
        setEditing(client);
        setForm({
            name: client.person?.name || client.companyName || "",
            companyName: client.companyName || "",
            gstin: client.gstin || "", pan: client.pan || "",
            email: client.email || "", phone: client.phone || "",
            address: client.address || "", city: client.city || "",
            state: client.state || "", pincode: client.pincode || "",
            type: client.type, billingType: client.billingType,
        });
        setShowModal(true);
    }

    const typeBadge = (type: string) => {
        const styles: Record<string, string> = {
            CUSTOMER: "bg-brand-primary/10 text-brand-primary border border-brand-primary/20",
            VENDOR: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
            BOTH: "bg-purple-500/10 text-purple-500 border border-purple-500/20",
        };
        return styles[type] || styles.CUSTOMER;
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-text-primary">CLIENT INTELLIGENCE</h1>
                <p className="text-xs tracking-wider text-text-tertiary mt-1 font-medium">RELATIONSHIP MANAGEMENT • CRM</p>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-4 gap-4">
                {[
                    { label: "TOTAL CLIENTS", value: metrics.total, icon: Users, color: "text-text-primary" },
                    { label: "CUSTOMERS", value: metrics.customers, icon: Building2, color: "text-brand-primary" },
                    { label: "VENDORS", value: metrics.vendors, icon: Truck, color: "text-amber-500" },
                    { label: "TOTAL OUTSTANDING", value: `Rs. ${metrics.totalOutstanding.toLocaleString("en-IN")}`, icon: IndianRupee, color: "text-emerald-500" },
                ].map((m, i) => (
                    <div key={i} className="bg-surface rounded-2xl border border-border-base p-5">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-semibold tracking-wider text-text-tertiary uppercase">{m.label}</span>
                            <m.icon className={`w-4 h-4 ${m.color} opacity-60`} />
                        </div>
                        <div className={`text-2xl font-bold ${m.color}`}>{m.value}</div>
                    </div>
                ))}
            </div>

            {/* Filters + Actions */}
            <div className="flex items-center gap-4">
                <div className="flex bg-surface rounded-lg border border-border-base p-1">
                    {["ALL", "CUSTOMER", "VENDOR"].map(t => (
                        <button key={t} onClick={() => setTypeFilter(t)}
                            className={`px-4 py-1.5 rounded-md text-xs font-bold transition ${typeFilter === t ? "bg-text-secondary text-surface" : "text-text-tertiary hover:text-text-primary"}`}>
                            {t === "ALL" ? "All" : t === "CUSTOMER" ? "Customers" : "Vendors"}
                        </button>
                    ))}
                </div>
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-tertiary" />
                    <input type="text" placeholder="Search by name, GSTIN, phone..." value={search}
                        onChange={e => setSearch(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 rounded-lg border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary focus:bg-surface transition-all" />
                </div>
                <button onClick={() => { setEditing(null); setForm(emptyForm); setShowModal(true); }}
                    className="flex items-center gap-2 bg-brand-primary text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-blue-600 transition-colors">
                    <Plus className="w-4 h-4" /> Add Client
                </button>
            </div>

            {/* Table */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="bg-surface-highlight">
                            {["Name / Company", "GSTIN", "Type", "Phone", "Invoices", "Outstanding", ""].map((h, i) => (
                                <th key={i} className="text-left px-4 py-3 text-xs font-bold tracking-wider text-text-tertiary uppercase">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.map(c => {
                            const outstanding = invoiceTotals[c.id]?.outstanding || 0;
                            return (
                                <tr key={c.id} onClick={() => router.push(`/clients/${c.id}`)}
                                    className="border-t border-border-base hover:bg-surface-hover cursor-pointer transition-colors">
                                    <td className="px-4 py-3">
                                        <div className="font-bold text-text-primary">{c.person?.name || c.companyName}</div>
                                        {c.companyName && c.person?.name && c.companyName !== c.person.name && (
                                            <div className="text-xs text-text-tertiary font-medium">{c.companyName}</div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-sm text-text-secondary font-mono">{c.gstin || "—"}</td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${typeBadge(c.type)}`}>{c.type}</span>
                                    </td>
                                    <td className="px-4 py-3 text-sm text-text-secondary">{c.phone || "—"}</td>
                                    <td className="px-4 py-3 text-sm text-text-secondary font-medium">{c._count?.invoices || 0}</td>
                                    <td className={`px-4 py-3 text-sm font-bold font-mono ${outstanding > 0 ? "text-amber-500" : "text-text-tertiary"}`}>
                                        {outstanding > 0 ? `Rs. ${outstanding.toLocaleString("en-IN")}` : "—"}
                                    </td>
                                    <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                                        <button onClick={() => startEdit(c)} className="p-1.5 hover:bg-surface-highlight text-text-tertiary hover:text-text-primary rounded transition-colors">
                                            <Edit className="w-4 h-4" />
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {filtered.length === 0 && !loading && (
                    <div className="text-center py-16 text-text-tertiary font-medium text-sm">
                        {search || typeFilter !== "ALL" ? "No clients match your filters" : "No clients yet. Add one or import from SleekBill."}
                    </div>
                )}
            </div>

            {/* Add/Edit Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in" onClick={() => setShowModal(false)}>
                    <div className="bg-surface rounded-[2rem] border border-border-base p-8 w-full max-w-lg max-h-[85vh] overflow-y-auto custom-scrollbar shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-2xl font-black text-text-primary tracking-tight">{editing ? "Edit" : "Add"} Client</h2>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-surface-highlight text-text-tertiary hover:text-text-primary transition-colors rounded-full"><X className="w-5 h-5" /></button>
                        </div>
                        <div className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Contact Name *</label>
                                <input placeholder="John Doe" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-medium focus:outline-none focus:border-brand-primary transition-colors" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Company Name</label>
                                <input placeholder="Acme Corp" value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-medium focus:outline-none focus:border-brand-primary transition-colors" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">GSTIN</label>
                                    <input placeholder="29ABCDE1234F1Z5" value={form.gstin} onChange={e => setForm({ ...form, gstin: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-mono focus:outline-none focus:border-brand-primary transition-colors uppercase" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">PAN</label>
                                    <input placeholder="ABCDE1234F" value={form.pan} onChange={e => setForm({ ...form, pan: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-mono focus:outline-none focus:border-brand-primary transition-colors uppercase" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Email</label>
                                    <input type="email" placeholder="john@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary transition-colors" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Phone</label>
                                    <input type="tel" placeholder="+91 9876543210" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-mono focus:outline-none focus:border-brand-primary transition-colors" />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Street Address</label>
                                <input placeholder="123 Main St..." value={form.address} onChange={e => setForm({ ...form, address: e.target.value })}
                                    className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary transition-colors" />
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">City</label>
                                    <input placeholder="City" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary transition-colors" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">State</label>
                                    <input placeholder="State" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary transition-colors" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Pincode</label>
                                    <input placeholder="123456" value={form.pincode} onChange={e => setForm({ ...form, pincode: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-mono focus:outline-none focus:border-brand-primary transition-colors" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Partner Type</label>
                                    <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-bold focus:outline-none focus:border-brand-primary transition-colors appearance-none cursor-pointer">
                                        <option value="CUSTOMER">Customer</option>
                                        <option value="VENDOR">Vendor</option>
                                        <option value="BOTH">Both</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-bold uppercase text-text-tertiary tracking-widest pl-1">Billing System</label>
                                    <select value={form.billingType} onChange={e => setForm({ ...form, billingType: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight focus:bg-surface text-text-primary text-sm font-bold focus:outline-none focus:border-brand-primary transition-colors appearance-none cursor-pointer">
                                        <option value="GST">GST Enabled</option>
                                        <option value="NON_GST">Non-GST / Exempt</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 mt-8 pt-6 border-t border-border-base">
                            <button onClick={() => setShowModal(false)} className="px-6 py-3 rounded-xl border border-border-base text-text-secondary font-bold text-xs uppercase tracking-widest hover:bg-surface-highlight transition-colors">Cancel</button>
                            <button onClick={handleSubmit} disabled={!form.name}
                                className="px-8 py-3 rounded-xl bg-brand-primary text-white text-xs uppercase tracking-widest font-black hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]">
                                {editing ? "Update Client" : "Create Client"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
