"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { getMonthlySummary } from "@/app/actions/reports";
import ExportCsvButton from "./ExportCsvButton";
import RequireAuth from "@/components/RequireAuth";

export default function ReportsPage() {
    const searchParams = useSearchParams();
    const now = new Date();
    const monthParam = searchParams.get("month");

    const selected = monthParam ??
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const [summary, setSummary] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const [year, month] = selected.split("-").map(Number);

    useEffect(() => {
        async function loadReport() {
            setLoading(true);
            try {
                // Monthly summary depends on year and month
                const data = await getMonthlySummary(year, month - 1);
                setSummary(data);
            } catch (error) {
                console.error("Failed to load report:", error);
            } finally {
                setLoading(false);
            }
        }
        loadReport();
    }, [year, month]);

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

                {summary && <ExportCsvButton year={year} month={month - 1} />}

                {loading ? (
                    <div className="text-slate-400 p-4">Loading report...</div>
                ) : summary ? (
                    <>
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

                            {summary.persons.map((p: any) => (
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

                            {summary.categories.map((c: any) => (
                                <div
                                    key={c.name}
                                    className="flex justify-between p-3 border-b border-slate-700 last:border-0"
                                >
                                    <span>{c.name}</span>
                                    <span>₹{c.total}</span>
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <div className="text-red-400 p-4">Error loading report.</div>
                )}
            </div>
        </RequireAuth>
    );
}
