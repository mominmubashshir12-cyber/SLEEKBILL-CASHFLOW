"use client";

import { getMonthlyTransactionsCSV } from "@/app/actions/reports";

export default function ExportCsvButton({
    year,
    month,
}: {
    year: number;
    month: number;
}) {
    return (
        <button
            onClick={async () => {
                const csv = await getMonthlyTransactionsCSV(year, month);
                const blob = new Blob([csv], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `transactions-${year}-${month + 1}.csv`;
                a.click();
                URL.revokeObjectURL(url);
            }}
            className="mb-6 px-4 py-2 bg-green-600 rounded hover:bg-green-700 transition"
        >
            Export CSV
        </button>
    );
}
