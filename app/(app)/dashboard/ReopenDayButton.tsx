"use client";
import { toast } from "sonner";

import { reopenDay } from "@/app/actions/dayLedger";
import { useModal } from "@/app/context/ModalContext";

export default function ReopenDayButton() {
    const { showAlert, showConfirm } = useModal();

    return (
        <button
            onClick={async () => {
                if (!await showConfirm("Reopen this day?", { title: "Reopen Day", type: "warning", confirmText: "Reopen" })) return;
                try {
                    await reopenDay();
                    location.reload();
                } catch (e: any) {
                    toast.error( e.message || "Failed to reopen day");
                }
            }}
            className="mt-4 bg-yellow-600 hover:bg-yellow-500 px-6 py-2 rounded text-white font-semibold transition-colors"
        >
            Reopen Day
        </button>
    );
}
