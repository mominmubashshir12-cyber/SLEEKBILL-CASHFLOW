"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, PlusCircle, Building } from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

export default function FirmSwitcher() {
    const { firms, currentFirm, switchFirm, isFirmsLoading } = useFirm();
    const [open, setOpen] = useState(false);

    if (isFirmsLoading) {
        return (
            <div className="w-full h-[60px] bg-surface animate-pulse rounded-xl border border-border-base" />
        );
    }

    return (
        <div className="relative">
            <button
                onClick={() => setOpen(!open)}
                className="w-full p-2.5 rounded-xl bg-surface border border-border-base hover:border-brand-primary/40 transition-all flex items-center justify-between group shadow-sm"
            >
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-8 h-8 rounded-lg bg-brand-primary/10 flex items-center justify-center text-brand-primary flex-shrink-0">
                        <Building className="w-4 h-4" />
                    </div>
                    <div className="text-left truncate">
                        <div className="text-sm font-bold text-text-primary truncate">
                            {currentFirm?.name || "Select Firm"}
                        </div>
                        <div className="text-[10px] font-semibold text-text-tertiary uppercase tracking-wider">
                            {currentFirm?.code || "---"}
                        </div>
                    </div>
                </div>
                <ChevronsUpDown className="w-4 h-4 text-text-tertiary group-hover:text-text-secondary flex-shrink-0" />
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute top-full left-0 right-0 mt-2 p-2 rounded-xl bg-surface border border-border-base shadow-xl z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                            <div className="px-2 py-1.5 mb-1">
                                <span className="text-[10px] uppercase font-black tracking-widest text-text-tertiary">Switch Firm</span>
                            </div>
                            {firms.map((firm) => (
                                <button
                                    key={firm.id}
                                    onClick={() => {
                                        switchFirm(firm.id);
                                        setOpen(false);
                                    }}
                                    className={`w-full flex items-center justify-between p-2 rounded-lg text-sm font-semibold transition-all ${currentFirm?.id === firm.id
                                            ? "bg-brand-primary/10 text-brand-primary"
                                            : "text-text-secondary hover:bg-surface-highlight hover:text-text-primary"
                                        }`}
                                >
                                    <span className="truncate pr-2">{firm.name}</span>
                                    {currentFirm?.id === firm.id && <Check className="w-4 h-4 flex-shrink-0" />}
                                </button>
                            ))}
                        </div>
                        <div className="pt-2 mt-2 border-t border-border-base">
                            <button
                                onClick={() => {
                                    setOpen(false);
                                    window.dispatchEvent(new CustomEvent('open-add-firm-modal'));
                                }}
                                className="w-full flex items-center gap-2 p-2.5 rounded-lg text-sm font-semibold text-brand-primary hover:bg-brand-primary/10 transition-all border border-transparent hover:border-brand-primary/20"
                            >
                                <PlusCircle className="w-4 h-4" />
                                <span>Add New Firm</span>
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
