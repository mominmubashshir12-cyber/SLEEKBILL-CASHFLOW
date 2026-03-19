"use client";
import { toast } from "sonner";

import { useRef } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useModal } from "@/app/context/ModalContext";
import { useRouter } from "@/hooks/useSafeRouter";
import { submitTransaction } from "@/app/actions/formHelpers";

export default function TransactionForm({
    txTypes,
    persons,
    categories
}: {
    txTypes: any[],
    persons: any[],
    categories: any[]
}) {
    const { user } = useAuth();
    const { showAlert, showConfirm } = useModal();
    const router = useRouter();
    const formRef = useRef<HTMLFormElement>(null);

    if (!user) return null;

    const handleSubmit = async (formData: FormData, force = false) => {
        const res = await submitTransaction(formData, Number(user.id), force);

        if (res?.duplicate && res.existingTransaction) {
            const tx = res.existingTransaction;
            const txDate = new Date(tx.date).toLocaleDateString('en-IN', {
                day: '2-digit', month: 'short', year: 'numeric'
            });

            const details = [
                `📅 Date: ${txDate}`,
                `💰 Amount: Rs. ${tx.amount?.toLocaleString('en-IN')}`,
                `📊 Type: ${tx.type || 'N/A'} (${tx.direction || ''})`,
                tx.category ? `🏷️ Category: ${tx.category}` : null,
                tx.person ? `👤 Party: ${tx.person}` : null,
                tx.note ? `📝 Note: ${tx.note}` : null,
                ``,
                `👤 Created by: ${tx.createdBy}`,
                tx.createdAt ? `🕐 Created at: ${new Date(tx.createdAt).toLocaleString('en-IN')}` : null
            ].filter(Boolean).join('\n');

            const confirmed = await showConfirm(
                `⚠️ Duplicate Transaction Detected!\n\nAn identical transaction already exists:\n\n${details}\n\nDo you still want to create this transaction?`,
                {
                    title: "Duplicate Transaction",
                    type: "error",
                    confirmText: "Proceed Anyway",
                    cancelText: "Cancel"
                }
            );

            if (confirmed) {
                // Re-submit with force=true to bypass duplicate check
                const forceRes = await submitTransaction(formData, Number(user.id), true);
                if (forceRes?.error) {
                    toast.error( forceRes.error);
                } else {
                    location.reload();
                }
            }
            return;
        }

        if (res?.error) {
            toast.error( res.error);
        } else {
            location.reload();
        }
    };

    return (
        <form
            ref={formRef}
            className="bg-surface p-6 rounded-xl border border-border-base mb-6 grid grid-cols-2 gap-4 shadow-sm"
            action={async (formData) => {
                await handleSubmit(formData);
            }}
        >
            <input
                name="date"
                type="date"
                defaultValue={new Date().toISOString().split("T")[0]}
                className="p-3 rounded-lg bg-surface-highlight text-text-primary border border-border-base focus:border-brand-primary placeholder:text-text-tertiary outline-none col-span-2 transition-all"
                required
            />

            <input
                name="amount"
                type="number"
                placeholder="Amount"
                className="p-3 rounded-lg bg-surface-highlight text-text-primary border border-border-base focus:border-brand-primary placeholder:text-text-tertiary outline-none transition-all"
                required
            />

            <select name="txTypeId" className="p-3 rounded-lg bg-surface-highlight text-text-primary border border-border-base focus:border-brand-primary outline-none transition-all" required defaultValue="">
                <option value="" disabled>Select type</option>
                {txTypes.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.direction})</option>
                ))}
            </select>

            <input
                name="person"
                list="persons"
                placeholder="Select or type person name"
                className="p-3 rounded-lg bg-surface-highlight text-text-primary border border-border-base focus:border-brand-primary placeholder:text-text-tertiary outline-none col-span-2 transition-all"
            />
            <datalist id="persons">
                {persons.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                ))}
                {/* Note: Datalist usually requires value to match input if selecting ID? No, datalist provides textual suggestions. 
                    If we want user to see name but submit Name, value should be Name. 
                    If input is text, value={p.name} works. */}
            </datalist>

            <input
                name="category"
                list="categories"
                placeholder="Select or type category"
                className="p-3 rounded-lg bg-surface-highlight text-text-primary border border-border-base focus:border-brand-primary placeholder:text-text-tertiary outline-none col-span-2 transition-all"
            />
            <datalist id="categories">
                {categories.map((c) => (
                    <option key={c.id} value={c.name} />
                ))}
            </datalist>

            <input
                name="note"
                placeholder="Note (optional)"
                className="p-3 rounded-lg bg-surface-highlight text-text-primary border border-border-base focus:border-brand-primary placeholder:text-text-tertiary outline-none col-span-2 transition-all"
            />

            <div className="col-span-2 flex items-center gap-4 bg-surface-highlight/50 p-4 rounded-lg border border-border-subtle">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        name="isRecurring"
                        className="w-5 h-5 rounded border-border-base text-brand-primary focus:ring-brand-primary bg-surface-highlight cursor-pointer"
                        onChange={(e) => {
                            const select = document.getElementById('freq-select');
                            if (select) (select as HTMLSelectElement).disabled = !e.target.checked;
                        }}
                    />
                    <span className="text-text-primary font-medium">Repeat Transaction</span>
                </label>

                <select
                    id="freq-select"
                    name="frequency"
                    className="p-2 rounded bg-surface-highlight text-text-primary border border-border-base disabled:opacity-50 disabled:cursor-not-allowed text-sm focus:border-brand-primary outline-none"
                    disabled
                >
                    <option value="MONTHLY">Monthly</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="DAILY">Daily</option>
                </select>
                <div className="text-xs text-text-tertiary ml-auto hidden sm:block">Starts on selected Date</div>
            </div>

            <button className="bg-brand-primary hover:bg-brand-hover col-span-2 py-3 rounded-lg text-white font-bold transition-all active:scale-[0.98] shadow-lg shadow-brand-primary/20 flex items-center justify-center gap-2">
                <span>Add Transaction</span>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
            </button>
        </form>
    );
}
