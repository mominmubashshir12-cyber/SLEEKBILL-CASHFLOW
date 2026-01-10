import { getMonthlySummary } from "@/app/actions/reports";
import ExportCsvButton from "./ExportCsvButton";

import RequireAuth from "@/components/RequireAuth";

export default async function ReportsPage(props: {
    searchParams: Promise<{ month?: string }>;
}) {
    const searchParams = await props.searchParams;
    const now = new Date();
    const selected =
        searchParams?.month ??
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const [year, month] = selected.split("-").map(Number);

    // Month in Date constructor is 0-indexed, but input type="month" gives 1-12.
    // So '2023-01' -> year 2023, month 1.
    // We want to pass 0 to getMonthlySummary if it expects 0-indexed.
    // Let's check getMonthlySummary: new Date(year, month, 1).
    // If we pass (2023, 1), that is February 1st.
    // So we need to subtract 1 from the input month.
    const summary = await getMonthlySummary(year, month - 1);

    return (
        <RequireAuth>
            <div className="max-w-xl">
                <h1 className="text-2xl font-bold mb-4">Monthly Report</h1>

                <form className="mb-6">
                    <input
                        type="month"
                        name="month"
                        defaultValue={selected}
                        className="bg-slate-800 p-2 rounded"
                    />
                    <button className="ml-3 px-4 py-2 bg-blue-600 rounded">
                        View
                    </button>
                </form>

                <ExportCsvButton year={year} month={month - 1} />

                <div className="bg-slate-800 p-4 rounded space-y-2">
                    <div className="flex justify-between">
                        <span>Total IN</span>
                        <span className="text-green-400">₹{summary.totalIn}</span>
                    </div>

                    <div className="flex justify-between">
                        <span>Total OUT</span>
                        <span className="text-red-400">₹{summary.totalOut}</span>
                    </div>

                    <div className="border-t border-slate-700 pt-2 flex justify-between font-bold">
                        <span>Net</span>
                        <span>₹{summary.net}</span>
                    </div>

                    <div className="text-sm text-slate-400">
                        Transactions: {summary.count}
                    </div>
                </div>

                {/* Person-wise Summary */}
                <h2 className="text-xl font-bold mt-8 mb-2">Person Summary</h2>

                <div className="bg-slate-800 rounded overflow-hidden mb-8">
                    {summary.persons.length === 0 && (
                        <div className="p-4 text-slate-400">No person transactions.</div>
                    )}

                    {summary.persons.map((p) => (
                        <div
                            key={p.name}
                            className="flex justify-between p-3 border-b border-slate-700 last:border-0"
                        >
                            <span>{p.name}</span>
                            <span className="text-sm text-slate-400">
                                In ₹{p.totalIn} | Out ₹{p.totalOut} | Net ₹{p.net}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Category-wise Summary */}
                <h2 className="text-xl font-bold mb-2">Category Summary</h2>

                <div className="bg-slate-800 rounded overflow-hidden">
                    {summary.categories.length === 0 && (
                        <div className="p-4 text-slate-400">No category data.</div>
                    )}

                    {summary.categories.map((c) => (
                        <div
                            key={c.name}
                            className="flex justify-between p-3 border-b border-slate-700 last:border-0"
                        >
                            <span>{c.name}</span>
                            <span>₹{c.total}</span>
                        </div>
                    ))}
                </div>
            </div>
        </RequireAuth>
    );
}
