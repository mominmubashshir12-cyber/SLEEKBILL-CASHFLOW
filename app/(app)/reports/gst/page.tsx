"use client";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import { Download, Search, FileText, ArrowLeft, Loader2, Calendar, FileBarChart, Scale, TrendingUp } from "lucide-react";
import { useFirm } from "@/contexts/FirmContext";

const API = "http://localhost:3456/api";

type TabT = "GSTR1" | "GSTR3B" | "HSN" | "OUTSTANDING";

const fmt2 = (n: number) => `Rs. ${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

export default function GSTReportsPage() {
    const router = useRouter();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [loading, setLoading] = useState(false);
    const [tab, setTab] = useState<TabT>("GSTR1");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const [gstr1, setGstr1] = useState<{ b2b: any[]; b2c: any[] }>({ b2b: [], b2c: [] });
    const [gstr3b, setGstr3b] = useState<{ registered: any[]; unregistered: any[] }>({ registered: [], unregistered: [] });
    const [hsn, setHsn] = useState<any[]>([]);
    const [outstanding, setOutstanding] = useState<any[]>([]);

    useEffect(() => {
        if (currentFirm) {
            load();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [tab, startDate, endDate, currentFirm, isFirmsLoading]);

    async function load() {
        setLoading(true);
        try {
            const q = new URLSearchParams();
            if (startDate) q.append("startDate", startDate);
            if (endDate) q.append("endDate", endDate);
            if (currentFirm?.id) q.append("firmId", String(currentFirm.id));

            if (tab === "GSTR1") {
                const res = await fetch(`${API}/reports/gstr1?${q.toString()}`);
                setGstr1(await res.json());
            } else if (tab === "GSTR3B") {
                const res = await fetch(`${API}/reports/gstr3b?${q.toString()}`);
                setGstr3b(await res.json());
            } else if (tab === "HSN") {
                const res = await fetch(`${API}/reports/hsn-summary?${q.toString()}`);
                setHsn(await res.json());
            } else if (tab === "OUTSTANDING") {
                const res = await fetch(`${API}/reports/outstanding?${q.toString()}`);
                setOutstanding(await res.json());
            }
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    // --- CSV Export Logic ---
    const exportCSV = (data: any[], filename: string) => {
        if (!data.length) return toast("No data to export");
        const headers = Object.keys(data[0]);
        const csvRows = [
            headers.join(","),
            ...data.map(row => headers.map(h => JSON.stringify(row[h] || "")).join(","))
        ];
        const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filename}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const handleExport = () => {
        if (tab === "GSTR1") {
            exportCSV([...gstr1.b2b, ...gstr1.b2c], "GSTR1_Sales");
        } else if (tab === "GSTR3B") {
            exportCSV([...gstr3b.registered, ...gstr3b.unregistered], "GSTR3B_Purchase");
        } else if (tab === "HSN") {
            exportCSV(hsn, "HSN_Summary");
        } else if (tab === "OUTSTANDING") {
            exportCSV(outstanding, "Outstanding_Receivables");
        }
    };

    // --- Render Helpers ---
    const renderTable = (headers: string[], renderRow: (item: any, i: number) => React.ReactNode, data: any[], emptyMsg: string) => (
        <div className="bg-surface rounded-2xl border border-border-base overflow-auto">
            <table className="w-full text-left whitespace-nowrap">
                <thead>
                    <tr className="bg-surface-hover/80 text-[10px] font-semibold tracking-wider text-text-secondary uppercase">
                        {headers.map((h, i) => <th key={i} className={`px-4 py-3 ${h.includes('Rs. ') || h.includes('Amount') || h === 'Taxable' || h === 'Total' || h === 'Qty' ? 'text-right' : ''}`}>{h}</th>)}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/30">
                    {data.map((item, i) => renderRow(item, i))}
                    {data.length === 0 && (
                        <tr><td colSpan={headers.length} className="px-4 py-8 text-center text-text-tertiary text-sm">{emptyMsg}</td></tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">

            {/* ── Header ── */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                <div>
                    <button onClick={() => router.push("/reports")} className="flex items-center gap-2 text-xs font-semibold text-text-secondary hover:text-text-primary mb-2 transition">
                        <ArrowLeft className="w-3 h-3" /> Back to Analytics Matrix
                    </button>
                    <h1 className="text-2xl font-bold tracking-tight text-text-primary flex items-center gap-2">
                        <FileBarChart className="w-6 h-6 text-fuchsia-400" /> TAX COMMAND
                    </h1>
                    <p className="text-xs tracking-wider text-text-tertiary mt-1">GST COMPLIANCE • COMPREHENSIVE REPORTS</p>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto">
                    {tab !== "OUTSTANDING" && (
                        <div className="flex items-center gap-2 bg-surface border border-border-base rounded-lg p-1.5 flex-1 md:flex-none">
                            <Calendar className="w-4 h-4 text-text-tertiary ml-2" />
                            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-transparent border-none text-text-primary text-xs focus:outline-none w-[110px]" />
                            <span className="text-text-tertiary">to</span>
                            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-transparent border-none text-text-primary text-xs focus:outline-none w-[110px]" />
                        </div>
                    )}
                    <button onClick={handleExport} className="flex flex-1 justify-center md:flex-none items-center gap-2 bg-surface border border-border-base text-text-primary px-4 py-2 rounded-lg text-sm font-medium hover:bg-surface-hover transition">
                        <Download className="w-4 h-4 text-emerald-400" /> Export CSV
                    </button>
                </div>
            </div>

            {/* ── Tabs ── */}
            <div className="flex bg-surface p-1 rounded-xl border border-border-base w-full overflow-x-auto hide-scrollbar">
                {[
                    { id: "GSTR1", label: "GSTR-1 Summary (Sales)", icon: TrendingUp, color: "text-purple-400" },
                    { id: "GSTR3B", label: "GSTR-3B Summary (Purchase)", icon: Scale, color: "text-blue-400" },
                    { id: "HSN", label: "HSN Summary", icon: FileText, color: "text-amber-400" },
                    { id: "OUTSTANDING", label: "Outstanding Receivables", icon: Search, color: "text-rose-400" },
                ].map(t => (
                    <button key={t.id} onClick={() => setTab(t.id as TabT)}
                        className={`flex-1 flex justify-center items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition whitespace-nowrap ${tab === t.id ? "bg-surface-highlight text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"}`}>
                        <t.icon className={`w-4 h-4 ${tab === t.id ? t.color : "opacity-50"}`} />
                        {t.label}
                    </button>
                ))}
            </div>

            {loading && <div className="py-20 flex justify-center"><Loader2 className="w-8 h-8 text-fuchsia-500 animate-spin" /></div>}

            {/* ── Content ── */}
            {!loading && (
                <div className="space-y-6">

                    {tab === "GSTR1" && (
                        <>
                            <div>
                                <h3 className="text-sm font-bold text-text-primary mb-3">B2B Invoices (Registered Clients)</h3>
                                {renderTable(["Inv #", "Date", "Client", "GSTIN", "Taxable", "CGST", "SGST", "IGST", "Total"], (row, i) => (
                                    <tr key={i} className="hover:bg-surface-hover/50">
                                        <td className="px-4 py-3 text-text-primary font-mono text-sm">{row.invoiceNumber}</td>
                                        <td className="px-4 py-3 text-text-secondary text-sm">{fmtDate(row.date)}</td>
                                        <td className="px-4 py-3 text-text-primary text-sm">{row.clientName}</td>
                                        <td className="px-4 py-3 text-text-secondary font-mono text-sm">{row.gstin}</td>
                                        <td className="px-4 py-3 text-right text-text-secondary font-mono text-sm">{fmt2(row.taxable)}</td>
                                        <td className="px-4 py-3 text-right text-purple-400/80 font-mono text-sm">{fmt2(row.cgst)}</td>
                                        <td className="px-4 py-3 text-right text-purple-400/80 font-mono text-sm">{fmt2(row.sgst)}</td>
                                        <td className="px-4 py-3 text-right text-purple-400/80 font-mono text-sm">{fmt2(row.igst)}</td>
                                        <td className="px-4 py-3 text-right text-text-primary font-mono font-bold text-sm">{fmt2(row.total)}</td>
                                    </tr>
                                ), gstr1.b2b, "No B2B invoices found in this period.")}
                            </div>

                            <div>
                                <h3 className="text-sm font-bold text-text-primary mb-3">B2C Invoices (Unregistered Clients)</h3>
                                {renderTable(["Inv #", "Date", "Client", "Taxable", "CGST", "SGST", "IGST", "Total"], (row, i) => (
                                    <tr key={i} className="hover:bg-surface-hover/50">
                                        <td className="px-4 py-3 text-text-primary font-mono text-sm">{row.invoiceNumber}</td>
                                        <td className="px-4 py-3 text-text-secondary text-sm">{fmtDate(row.date)}</td>
                                        <td className="px-4 py-3 text-text-primary text-sm">{row.clientName}</td>
                                        <td className="px-4 py-3 text-right text-text-secondary font-mono text-sm">{fmt2(row.taxable)}</td>
                                        <td className="px-4 py-3 text-right text-purple-400/80 font-mono text-sm">{fmt2(row.cgst)}</td>
                                        <td className="px-4 py-3 text-right text-purple-400/80 font-mono text-sm">{fmt2(row.sgst)}</td>
                                        <td className="px-4 py-3 text-right text-purple-400/80 font-mono text-sm">{fmt2(row.igst)}</td>
                                        <td className="px-4 py-3 text-right text-text-primary font-mono font-bold text-sm">{fmt2(row.total)}</td>
                                    </tr>
                                ), gstr1.b2c, "No B2C invoices found in this period.")}
                            </div>
                        </>
                    )}

                    {tab === "GSTR3B" && (
                        <>
                            <div>
                                <h3 className="text-sm font-bold text-text-primary mb-3">Registered Purchases (Available for ITC)</h3>
                                {renderTable(["Bill #", "Vendor Bill #", "Date", "Vendor", "GSTIN", "Taxable", "CGST", "SGST", "IGST", "Total"], (row, i) => (
                                    <tr key={i} className="hover:bg-surface-hover/50">
                                        <td className="px-4 py-3 text-text-primary font-mono text-sm">{row.billNumber}</td>
                                        <td className="px-4 py-3 text-text-secondary font-mono text-sm">{row.vendorBillNo || "—"}</td>
                                        <td className="px-4 py-3 text-text-secondary text-sm">{fmtDate(row.date)}</td>
                                        <td className="px-4 py-3 text-text-primary text-sm">{row.clientName}</td>
                                        <td className="px-4 py-3 text-text-secondary font-mono text-sm">{row.gstin}</td>
                                        <td className="px-4 py-3 text-right text-text-secondary font-mono text-sm">{fmt2(row.taxable)}</td>
                                        <td className="px-4 py-3 text-right text-blue-400/80 font-mono text-sm">{fmt2(row.cgst)}</td>
                                        <td className="px-4 py-3 text-right text-blue-400/80 font-mono text-sm">{fmt2(row.sgst)}</td>
                                        <td className="px-4 py-3 text-right text-blue-400/80 font-mono text-sm">{fmt2(row.igst)}</td>
                                        <td className="px-4 py-3 text-right text-text-primary font-mono font-bold text-sm">{fmt2(row.total)}</td>
                                    </tr>
                                ), gstr3b.registered, "No registered purchases found in this period.")}
                            </div>

                            <div>
                                <h3 className="text-sm font-bold text-text-primary mb-3">Unregistered Purchases</h3>
                                {renderTable(["Bill #", "Date", "Vendor", "Taxable", "Tax", "Total"], (row, i) => (
                                    <tr key={i} className="hover:bg-surface-hover/50">
                                        <td className="px-4 py-3 text-text-primary font-mono text-sm">{row.billNumber}</td>
                                        <td className="px-4 py-3 text-text-secondary text-sm">{fmtDate(row.date)}</td>
                                        <td className="px-4 py-3 text-text-primary text-sm">{row.clientName}</td>
                                        <td className="px-4 py-3 text-right text-text-secondary font-mono text-sm">{fmt2(row.taxable)}</td>
                                        <td className="px-4 py-3 text-right text-text-tertiary font-mono text-sm">{fmt2(row.cgst + row.sgst + row.igst)}</td>
                                        <td className="px-4 py-3 text-right text-text-primary font-mono font-bold text-sm">{fmt2(row.total)}</td>
                                    </tr>
                                ), gstr3b.unregistered, "No unregistered purchases found in this period.")}
                            </div>
                        </>
                    )}

                    {tab === "HSN" && (
                        <div>
                            <h3 className="text-sm font-bold text-text-primary mb-3">HSN Code Summary (Sales)</h3>
                            {renderTable(["HSN Code", "Description", "Qty", "Unit", "Taxable Value", "CGST", "SGST", "IGST", "Total Tax"], (row, i) => (
                                <tr key={i} className="hover:bg-surface-hover/50">
                                    <td className="px-4 py-3 text-amber-400 font-mono font-bold text-sm">{row.hsn}</td>
                                    <td className="px-4 py-3 text-text-primary text-sm">{row.description}</td>
                                    <td className="px-4 py-3 text-right text-text-primary font-mono text-sm">{row.qty}</td>
                                    <td className="px-4 py-3 text-text-secondary text-sm uppercase">{row.unit}</td>
                                    <td className="px-4 py-3 text-right text-text-secondary font-mono text-sm">{fmt2(row.taxable)}</td>
                                    <td className="px-4 py-3 text-right text-amber-400/80 font-mono text-sm">{fmt2(row.cgst)}</td>
                                    <td className="px-4 py-3 text-right text-amber-400/80 font-mono text-sm">{fmt2(row.sgst)}</td>
                                    <td className="px-4 py-3 text-right text-amber-400/80 font-mono text-sm">{fmt2(row.igst)}</td>
                                    <td className="px-4 py-3 text-right text-text-primary font-mono font-bold text-sm">{fmt2(row.totalTax)}</td>
                                </tr>
                            ), hsn, "No items sold in this period.")}
                        </div>
                    )}

                    {tab === "OUTSTANDING" && (
                        <div>
                            <div className="flex justify-between items-end mb-3">
                                <h3 className="text-sm font-bold text-white">Outstanding Receivables (Client-wise)</h3>
                                <span className="text-xs text-rose-400 font-semibold bg-rose-500/10 px-3 py-1 rounded border border-rose-500/20">
                                    Total Outstanding: {fmt2(outstanding.reduce((s, o) => s + o.outstanding, 0))}
                                </span>
                            </div>
                            {renderTable(["Client", "Phone", "Total Invoiced", "Total Paid", "Outstanding Amount", "Overdue (Past Due Date)"], (row, i) => (
                                <tr key={i} className="hover:bg-surface-hover/50">
                                    <td className="px-4 py-3 text-text-primary font-medium text-sm">{row.clientName}</td>
                                    <td className="px-4 py-3 text-text-secondary text-sm">{row.phone}</td>
                                    <td className="px-4 py-3 text-right text-text-secondary font-mono text-sm">{fmt2(row.totalInvoiced)}</td>
                                    <td className="px-4 py-3 text-right text-emerald-400/80 font-mono text-sm">{fmt2(row.totalPaid)}</td>
                                    <td className="px-4 py-3 text-right text-text-primary font-mono font-bold text-sm">{fmt2(row.outstanding)}</td>
                                    <td className={`px-4 py-3 text-right font-mono font-bold text-sm ${row.overdueAmount > 0 ? "text-rose-400" : "text-text-tertiary"}`}>
                                        {row.overdueAmount > 0 ? fmt2(row.overdueAmount) : "—"}
                                    </td>
                                </tr>
                            ), outstanding, "All receivables are cleared! No outstanding amounts.")}
                        </div>
                    )}

                </div>
            )}
        </div>
    );
}
