"use client";

import { reopenDay } from "@/app/actions/dayLedger";

export default function ReopenDayButton() {
    return (
        <button
            onClick={async () => {
                if (!confirm("Reopen this day?")) return;
                try {
                    await reopenDay();
                    location.reload();
                } catch (e: any) {
                    alert(e.message || "Failed to reopen day");
                }
            }}
            className="mt-4 bg-yellow-600 hover:bg-yellow-500 px-6 py-2 rounded text-white font-semibold transition-colors"
        >
            Reopen Day
        </button>
    );
}
