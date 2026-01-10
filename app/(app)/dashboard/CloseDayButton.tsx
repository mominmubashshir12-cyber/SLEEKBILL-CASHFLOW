"use client";

import { closeToday } from "@/app/actions/dayLedger";

export default function CloseDayButton() {
    return (
        <button
            onClick={async () => {
                if (!confirm("Are you sure you want to CLOSE the day? This cannot be undone.")) return;
                try {
                    const res = await closeToday();
                    if (res && 'error' in res) {
                        alert(res.error);
                    } else if (res && res.success) {
                        location.reload();
                    }
                } catch (e: any) {
                    alert(e.message || "Failed to close day");
                }
            }}
            className="bg-red-600 hover:bg-red-500 w-full mt-6 py-3 rounded font-bold text-white shadow-lg transition-colors"
        >
            🔒 Close Day
        </button>
    );
}
