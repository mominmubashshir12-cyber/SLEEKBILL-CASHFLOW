"use client";
import { toast } from "sonner";

import { useState } from "react";
import { openToday } from "@/app/actions/dayLedger";
import { useModal } from "@/app/context/ModalContext";

export default function OpenDayForm({ suggestedOpening }: { suggestedOpening: number }) {
    const { showAlert, showConfirm } = useModal();
    const [opening, setOpening] = useState(suggestedOpening);
    const [loading, setLoading] = useState(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!await showConfirm(`Open day with Opening Balance: Rs. ${opening}?`, { title: "Open Day", type: "info", confirmText: "Open Day" })) return;

        setLoading(true);
        try {
            await openToday(Number(opening));
            location.reload();
        } catch (e: any) {
            toast.error( e.message);
            setLoading(false);
        }
    }

    return (
        <div className="bg-slate-800 p-6 rounded-lg border border-slate-700 shadow-lg mb-8">
            <h2 className="text-xl font-bold mb-4 text-blue-400">👋 Start Your Day</h2>
            <p className="text-slate-400 mb-4">
                The ledger for today is not open yet. Please confirm the opening balance.
            </p>

            <form onSubmit={handleSubmit} className="flex gap-4 items-end">
                <div>
                    <label className="block text-xs text-slate-500 uppercase font-bold mb-1">
                        Opening Balance
                    </label>
                    <div className="relative">
                        <span className="absolute left-3 top-2 text-slate-400">Rs. </span>
                        <input
                            type="number"
                            value={opening}
                            onChange={(e) => setOpening(Number(e.target.value))}
                            className="bg-slate-900 border border-slate-700 rounded p-2 pl-6 text-white w-48 font-mono text-lg"
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={loading}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded font-bold disabled:opacity-50"
                >
                    {loading ? "Opening..." : "Open Day"}
                </button>
            </form>
        </div>
    );
}
