"use client";
import { toast } from "sonner";

import { openToday } from "@/app/actions/dayLedger";
import { useModal } from "@/app/context/ModalContext";

export default function OpenDayCard({ lastBalance }: { lastBalance: number }) {
    const { showAlert } = useModal();

    return (
        <div className="flex items-center justify-center h-full min-h-[50vh]">
            <div className="bg-slate-800 p-8 rounded-lg text-center shadow-lg border border-slate-700">
                <h2 className="text-2xl font-bold mb-4">Open Today's Ledger</h2>
                <p className="text-slate-400 mb-6">
                    Yesterday Closing Balance: <span className="text-white font-mono font-bold">Rs. {lastBalance}</span>
                </p>

                <button
                    onClick={async () => {
                        try {
                            await openToday(lastBalance);
                            location.reload();
                        } catch (e: any) {
                            toast.error( e.message || "Failed to open day");
                        }
                    }}
                    className="bg-green-600 px-6 py-3 rounded hover:bg-green-500 font-bold transition-all"
                >
                    Open Day
                </button>
            </div>
        </div>
    );
}
