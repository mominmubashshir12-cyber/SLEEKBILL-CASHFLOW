"use client";

import { useState, useEffect } from "react";
import { X, Building2, Save } from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

export default function AddFirmModal() {
    const { refreshFirms, switchFirm } = useFirm();
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    const [formData, setFormData] = useState({
        name: "",
        code: "",
        businessName: "",
        gstin: "",
        phone: "",
        email: "",
    });

    useEffect(() => {
        const handleOpen = () => setIsOpen(true);
        window.addEventListener("open-add-firm-modal", handleOpen);
        return () => window.removeEventListener("open-add-firm-modal", handleOpen);
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        setError("");
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name.trim() || !formData.code.trim()) {
            setError("Firm Name and Code are required.");
            return;
        }

        setIsLoading(true);
        setError("");

        try {
            const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3456";
            const res = await fetch(`${API_BASE_URL}/api/firms`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                throw new Error(data.error || `Failed to create firm (${res.status})`);
            }

            const newFirm = await res.json();
            await refreshFirms();
            switchFirm(newFirm.id);
            handleClose();
        } catch (err: any) {
            const message = err.message || "Failed to create firm. Please check your connection.";
            setError(message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleClose = () => {
        setIsOpen(false);
        setFormData({ name: "", code: "", businessName: "", gstin: "", phone: "", email: "" });
        setError("");
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
            <div className="relative w-full max-w-md bg-surface border border-border-base rounded-2xl shadow-2xl p-6 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brand-primary/10 flex items-center justify-center text-brand-primary">
                            <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-text-primary">Add New Firm</h2>
                            <p className="text-xs text-text-tertiary">Create a new business profile</p>
                        </div>
                    </div>
                    <button onClick={handleClose} className="p-2 rounded-xl hover:bg-surface-highlight text-text-tertiary hover:text-text-primary transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-sm font-medium">
                            {error}
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Firm Name *</label>
                            <input
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="e.g. Horizon Tech"
                                className="w-full bg-app-bg border border-border-base rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary/50 focus:ring-1 focus:ring-brand-primary/50 transition-all font-medium"
                                required
                            />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Short Code *</label>
                            <input
                                type="text"
                                name="code"
                                value={formData.code}
                                onChange={handleChange}
                                placeholder="e.g. HT"
                                maxLength={5}
                                className="w-full bg-app-bg border border-border-base rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary/50 focus:ring-1 focus:ring-brand-primary/50 transition-all font-medium uppercase"
                                required
                            />
                        </div>
                        <div className="col-span-2">
                            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Legal Business Name</label>
                            <input
                                type="text"
                                name="businessName"
                                value={formData.businessName}
                                onChange={handleChange}
                                placeholder="e.g. Horizon Technologies Pvt Ltd"
                                className="w-full bg-app-bg border border-border-base rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary/50 focus:ring-1 focus:ring-brand-primary/50 transition-all font-medium"
                            />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">GSTIN</label>
                            <input
                                type="text"
                                name="gstin"
                                value={formData.gstin}
                                onChange={handleChange}
                                placeholder="e.g. 27ABC..."
                                className="w-full bg-app-bg border border-border-base rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary/50 focus:ring-1 focus:ring-brand-primary/50 transition-all font-medium uppercase"
                            />
                        </div>
                        <div className="col-span-2 sm:col-span-1">
                            <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">Phone</label>
                            <input
                                type="text"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="e.g. 9876543210"
                                className="w-full bg-app-bg border border-border-base rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary/50 focus:ring-1 focus:ring-brand-primary/50 transition-all font-medium"
                            />
                        </div>
                    </div>

                    <div className="pt-4 flex gap-3">
                        <button
                            type="button"
                            onClick={handleClose}
                            className="flex-1 px-4 py-3 rounded-xl border border-border-base text-text-secondary hover:text-text-primary hover:bg-surface-highlight font-semibold text-sm transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isLoading}
                            className="flex-1 px-4 py-3 rounded-xl bg-brand-primary hover:bg-brand-primary-hover text-white font-semibold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isLoading ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                <>
                                    <Save className="w-4 h-4" />
                                    <span>Create Firm</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
