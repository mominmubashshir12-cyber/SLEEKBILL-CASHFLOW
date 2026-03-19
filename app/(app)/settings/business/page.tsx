"use client";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { Building2, Save, ArrowLeft, Loader2, MapPin, Landmark, Settings, Hash, FileText } from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

export default function BusinessProfilePage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading, refreshFirms } = useFirm();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [form, setForm] = useState({
        name: "", code: "",
        businessName: "", gstin: "", pan: "",
        phone: "", email: "", website: "",
        address: "", city: "", state: "", pincode: "",
        bankName: "", accountNumber: "", ifsc: "", upiId: "",
        invoicePrefix: "INV-", purchaseBillPrefix: "PB-", quotationPrefix: "QT-",
        challanPrefix: "DC-", creditNotePrefix: "CN-", debitNotePrefix: "DN-",
        invoiceTerms: ""
    });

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
            const res = await fetch(`${API}/firms/${currentFirm?.id}`);
            if (res.ok) {
                const data = await res.json();
                setForm(prev => ({ ...prev, ...data }));
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }

    async function handleSave(e: React.FormEvent) {
        e.preventDefault();
        if (!currentFirm) return;
        setSaving(true);
        try {
            const res = await fetch(`${API}/firms/${currentFirm.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form)
            });
            if (!res.ok) throw new Error("Failed to save profile");
            toast("Firm settings saved successfully");
            refreshFirms();
        } catch (e: any) {
            toast(e.message || "Something went wrong");
        } finally {
            setSaving(false);
        }
    }

    const Label = ({ children }: { children: React.ReactNode }) => (
        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1.5">{children}</label>
    );

    const inp = "w-full px-3 py-2 rounded-lg border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-brand-primary transition";

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto pb-12 space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.push("/settings")} className="p-2 bg-surface hover:bg-surface-hover rounded-lg border border-border-base transition">
                        <ArrowLeft className="w-4 h-4 text-text-secondary" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2 text-wrap">
                            <Building2 className="w-6 h-6 text-brand-primary" /> {currentFirm?.name.toUpperCase()} SETTINGS
                        </h1>
                        <p className="text-xs tracking-wider text-text-tertiary mt-1">FIRM DETAILS • INVOICING PREFERENCES</p>
                    </div>
                </div>
                <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 bg-brand-primary hover:bg-brand-hover text-white px-5 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Changes
                </button>
            </div>

            <form id="profileForm" onSubmit={handleSave} className="space-y-6">

                {/* Core Info */}
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4 border-b border-gray-700 pb-3">
                        <Building2 className="w-4 h-4 text-brand-primary" /> Basic Information
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-2">
                            <Label>Firm Name (Internal)</Label>
                            <input value={form.name || ""} onChange={e => setForm({ ...form, name: e.target.value })} className={inp} />
                        </div>
                        <div>
                            <Label>Firm Code</Label>
                            <input value={form.code || ""} readOnly className={`${inp} bg-surface-highlight cursor-not-allowed uppercase font-mono`} />
                        </div>
                        <div className="md:col-span-3">
                            <Label>Display Business Name (On Invoices)</Label>
                            <input value={form.businessName || ""} onChange={e => setForm({ ...form, businessName: e.target.value })} className={inp} placeholder="Your Company Name" />
                        </div>
                        <div>
                            <Label>Phone</Label>
                            <input value={form.phone || ""} onChange={e => setForm({ ...form, phone: e.target.value })} className={inp} />
                        </div>
                        <div>
                            <Label>Email</Label>
                            <input type="email" value={form.email || ""} onChange={e => setForm({ ...form, email: e.target.value })} className={inp} />
                        </div>
                        <div>
                            <Label>Website</Label>
                            <input value={form.website || ""} onChange={e => setForm({ ...form, website: e.target.value })} className={inp} placeholder="Optional" />
                        </div>
                    </div>
                </div>

                {/* Address */}
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4 border-b border-gray-700 pb-3">
                        <MapPin className="w-4 h-4 text-emerald-400" /> Address Details
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="md:col-span-3">
                            <Label>Full Address</Label>
                            <input value={form.address || ""} onChange={e => setForm({ ...form, address: e.target.value })} className={inp} />
                        </div>
                        <div>
                            <Label>City</Label>
                            <input value={form.city || ""} onChange={e => setForm({ ...form, city: e.target.value })} className={inp} />
                        </div>
                        <div>
                            <Label>State</Label>
                            <input value={form.state || ""} onChange={e => setForm({ ...form, state: e.target.value })} className={inp} placeholder="e.g. Maharashtra" />
                        </div>
                        <div>
                            <Label>Pincode</Label>
                            <input value={form.pincode || ""} onChange={e => setForm({ ...form, pincode: e.target.value })} className={inp} />
                        </div>
                    </div>
                </div>

                {/* Legal & Banking */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-surface rounded-2xl border border-border-base p-6">
                        <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4 border-b border-gray-700 pb-3">
                            <FileText className="w-4 h-4 text-rose-400" /> Legal & Tax
                        </h2>
                        <div className="space-y-4">
                            <div>
                                <Label>GSTIN</Label>
                                <input value={form.gstin || ""} onChange={e => setForm({ ...form, gstin: e.target.value })} className={`${inp} font-mono uppercase`} placeholder="22AAAAA0000A1Z5" />
                            </div>
                            <div>
                                <Label>PAN</Label>
                                <input value={form.pan || ""} onChange={e => setForm({ ...form, pan: e.target.value })} className={`${inp} font-mono uppercase`} placeholder="ABCDE1234F" />
                            </div>
                        </div>
                    </div>

                    <div className="bg-surface rounded-2xl border border-border-base p-6">
                        <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4 border-b border-gray-700 pb-3">
                            <Landmark className="w-4 h-4 text-yellow-400" /> Bank Details
                        </h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                                <Label>Bank Name</Label>
                                <input value={form.bankName || ""} onChange={e => setForm({ ...form, bankName: e.target.value })} className={inp} />
                            </div>
                            <div>
                                <Label>Account Number</Label>
                                <input value={form.accountNumber || ""} onChange={e => setForm({ ...form, accountNumber: e.target.value })} className={`${inp} font-mono`} />
                            </div>
                            <div>
                                <Label>IFSC Code</Label>
                                <input value={form.ifsc || ""} onChange={e => setForm({ ...form, ifsc: e.target.value })} className={`${inp} font-mono uppercase`} />
                            </div>
                            <div className="col-span-2">
                                <Label>UPI ID (Optional)</Label>
                                <input value={form.upiId || ""} onChange={e => setForm({ ...form, upiId: e.target.value })} className={inp} placeholder="user@bank" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Preferences */}
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <h2 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4 border-b border-gray-700 pb-3">
                        <Settings className="w-4 h-4 text-blue-400" /> Invoicing Preferences
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div><Label>Invoice Prefix</Label><input value={form.invoicePrefix || ""} onChange={e => setForm({ ...form, invoicePrefix: e.target.value })} className={`${inp} font-mono`} /></div>
                        <div><Label>Purch. Bill Prefix</Label><input value={form.purchaseBillPrefix || ""} onChange={e => setForm({ ...form, purchaseBillPrefix: e.target.value })} className={`${inp} font-mono`} /></div>
                        <div><Label>Quote Prefix</Label><input value={form.quotationPrefix || ""} onChange={e => setForm({ ...form, quotationPrefix: e.target.value })} className={`${inp} font-mono`} /></div>
                        <div><Label>Challan Prefix</Label><input value={form.challanPrefix || ""} onChange={e => setForm({ ...form, challanPrefix: e.target.value })} className={`${inp} font-mono`} /></div>
                        <div><Label>CN Prefix</Label><input value={form.creditNotePrefix || ""} onChange={e => setForm({ ...form, creditNotePrefix: e.target.value })} className={`${inp} font-mono`} /></div>
                        <div><Label>DN Prefix</Label><input value={form.debitNotePrefix || ""} onChange={e => setForm({ ...form, debitNotePrefix: e.target.value })} className={`${inp} font-mono`} /></div>
                    </div>
                    <div>
                        <Label>Default Invoice Terms & Conditions</Label>
                        <textarea rows={4} value={form.invoiceTerms || ""} onChange={e => setForm({ ...form, invoiceTerms: e.target.value })} className={inp} placeholder="Terms of service, return policy, payment instructions..." />
                    </div>
                </div>
            </form>
        </div>
    );
}
