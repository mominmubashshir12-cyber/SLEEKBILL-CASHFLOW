"use client";

import { closeToday } from "@/app/actions/dayLedger";
import { useModal } from "@/app/context/ModalContext";

export default function CloseDayButton() {
    const { showAlert, showConfirm } = useModal();

    return (
        <button
            onClick={async () => {
                if (!await showConfirm("Are you sure you want to CLOSE the day? This cannot be undone.", { title: "Close Day", type: "warning", confirmText: "Close Day" })) return;
                try {
                    const res = await closeToday();
                    if (res && 'error' in res) {
                        showAlert(res.error, { type: "error" });
                    } else if (res && res.success) {
                        location.reload();
                    }
                } catch (e: any) {
                    showAlert(e.message || "Failed to close day", { type: "error" });
                }
            }}
            className="bg-red-600 hover:bg-red-500 w-full mt-6 py-3 rounded font-bold text-white shadow-lg transition-colors"
        >
            🔒 Close Day
        </button>
    );
}
