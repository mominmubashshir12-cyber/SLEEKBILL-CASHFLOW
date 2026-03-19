"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "@/hooks/useSafeRouter";
import {
    ArrowLeft, Building2, User, Phone, Mail, MapPin,
    FileText, ShoppingCart, TrendingUp, IndianRupee,
    Plus, Calendar, CheckCircle2, Clock, AlertCircle, ArrowLeftRight
} from "lucide-react";

const API = "http://localhost:3456/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Client {
    id: number;
    companyName?: string;
    person?: { id: number; name: string };
    gstin?: string;
    pan?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    type: string;
    billingType?: string;
    isActive: boolean;
}

interface Invoice {
    id: number;
    invoiceNumber: string;
    date: string;
    dueDate?: string;
    grandTotal: number;
    amountPaid: number;
    balanceDue: number;
    status: string;
    payments?: Payment[];
}

interface PurchaseBill {
    id: number;
    billNumber: string;
    date: string;
    grandTotal: number;
    amountPaid: number;
    balanceDue: number;
    status: string;
}

interface Payment {
    id: number;
    date: string;
    amount: number;
    mode: string;
    reference?: string;
    note?: string;
}

interface LedgerEntry {
    date: string;
    type: string;
    ref?: string;
    description?: string;
    effect: "DEBIT" | "CREDIT";
    amount: number;
    runningBalance: number;
}

type Tab = "statement" | "invoices" | "bills";

// ─── Status badge helpers ──────────────────────────────────────────────────────

const STATUS: Record<string, string> = {
    PAID: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
    UNPAID: "bg-surface-highlight text-text-secondary border border-border-base",
    PARTIALLY_PAID: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
    OVERDUE: "bg-rose-500/10 text-rose-500 border border-rose-500/20",
    CANCELLED: "bg-surface-highlight text-text-tertiary border border-border-base",
};
const statusClass = (s: string) => STATUS[s] || STATUS.UNPAID;

const TYPE_BADGE: Record<string, string> = {
    CUSTOMER: "bg-brand-primary/10 text-brand-primary border border-brand-primary/20",
    VENDOR: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
    BOTH: "bg-purple-500/10 text-purple-500 border border-purple-500/20",
};

const fmt = (n: number) => `Rs. ${n.toLocaleString("en-IN")}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB");

// ─── Component ────────────────────────────────────────────────────────────────

export default function ClientDetailView({ id: idProp }: { id: string }) {
    const router = useRouter();
    const id = Number(idProp);

    const [client, setClient] = useState<Client | null>(null);
    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [bills, setBills] = useState<PurchaseBill[]>([]);
    const [ledger, setLedger] = useState<LedgerEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [tab, setTab] = useState<Tab>("statement");

    // Date range for statement
    const defaultStart = () => {
        const d = new Date();
        d.setMonth(d.getMonth() - 3);
        return d.toISOString().split("T")[0];
    };
    const [startDate, setStartDate] = useState(defaultStart);
    const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);

    useEffect(() => { load(); }, [id]);
    useEffect(() => { if (client) loadStatement(); }, [startDate, endDate]);

    async function load() {
        try {
            setLoading(true);
            const [clientRes, invRes, billRes, stmtRes] = await Promise.all([
                fetch(`${API}/clients/${id}`),
                fetch(`${API}/invoices?clientId=${id}`),
                fetch(`${API}/purchase-bills?clientId=${id}`),
                fetch(`${API}/clients/${id}/statement?startDate=${startDate}&endDate=${endDate}`),
            ]);
            if (!clientRes.ok) throw new Error("Client not found");
            const [clientData, invData, billData, stmtData] = await Promise.all([
                clientRes.json(), invRes.json(), billRes.json(), stmtRes.json()
            ]);
            setClient(clientData);
            setInvoices(Array.isArray(invData) ? invData : []);
            setBills(Array.isArray(billData) ? billData : []);
            setLedger(stmtData?.ledger || []);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    async function loadStatement() {
        try {
            const res = await fetch(`${API}/clients/${id}/statement?startDate=${startDate}&endDate=${endDate}`);
            const data = await res.json();
            setLedger(data?.ledger || []);
        } catch (e) { console.error(e); }
    }

    const metrics = useMemo(() => {
        const totalInvoiced = invoices.reduce((s, i) => s + i.grandTotal, 0);
        const totalPaid = invoices.reduce((s, i) => s + i.amountPaid, 0);
        const outstanding = invoices.reduce((s, i) => s + i.balanceDue, 0);
        const totalPurchases = bills.reduce((s, b) => s + b.grandTotal, 0);
        const overdueCount = invoices.filter(
            i => i.status !== "PAID" && i.dueDate && new Date(i.dueDate) < new Date()
        ).length;
        return { totalInvoiced, totalPaid, outstanding, totalPurchases, overdueCount };
    }, [invoices, bills]);

    const allPayments = useMemo(() =>
        invoices.flatMap(i => (i.payments || []).map(p => ({ ...p, invoiceNumber: i.invoiceNumber })))
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
        [invoices]
    );

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
        </div>
    );

    if (error || !client) return (
        <div className="p-8 text-rose-500 font-mono font-bold text-center">{error || "Client not found"}</div>
    );

    const displayName = client.companyName || client.person?.name || "Unknown";

    return (
        <div className="space-y-6">

            {/* ── Back + Header ─────────────────────────────────────────── */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => router.push("/clients")}
                    className="p-2 rounded-xl bg-surface-highlight border border-border-base hover:bg-surface-hover hover:text-text-primary text-text-tertiary transition-colors"
                >
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                        <h1 className="text-2xl font-black text-text-primary truncate">{displayName}</h1>
                        <span className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-widest font-bold ${TYPE_BADGE[client.type] || TYPE_BADGE.CUSTOMER}`}>
                            {client.type}
                        </span>
                        {metrics.overdueCount > 0 && (
                            <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/20 uppercase tracking-widest">
                                <AlertCircle className="w-3 h-3" /> {metrics.overdueCount} Overdue
                            </span>
                        )}
                    </div>
                    {client.gstin && (
                        <p className="text-xs text-text-tertiary mt-1 font-mono font-bold">GSTIN: <span className="text-text-secondary">{client.gstin}</span></p>
                    )}
                </div>
            </div>

            {/* ── Two Column Layout ─────────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left: Info Card + Metric Cards */}
                <div className="space-y-4">

                    {/* Client Info Card */}
                    <div className="bg-surface rounded-[2rem] border border-border-base p-6 space-y-4 shadow-sm">
                        <h3 className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-4">Client Info</h3>

                        {client.person?.name && client.companyName && (
                            <div className="flex items-start gap-4 p-3 rounded-2xl bg-surface-highlight border border-border-base">
                                <User className="w-5 h-5 text-brand-primary shrink-0" />
                                <div>
                                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Contact</p>
                                    <p className="text-sm text-text-primary font-bold">{client.person.name}</p>
                                </div>
                            </div>
                        )}

                        {client.phone && (
                            <div className="flex items-start gap-3 px-2">
                                <Phone className="w-4 h-4 text-text-tertiary mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">Phone</p>
                                    <a href={`tel:${client.phone}`} className="text-sm text-brand-primary font-mono font-bold hover:text-blue-500 transition-colors">
                                        {client.phone}
                                    </a>
                                </div>
                            </div>
                        )}

                        {client.email && (
                            <div className="flex items-start gap-3 px-2">
                                <Mail className="w-4 h-4 text-text-tertiary mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">Email</p>
                                    <a href={`mailto:${client.email}`} className="text-sm text-brand-primary font-bold hover:text-blue-500 transition-colors break-all">
                                        {client.email}
                                    </a>
                                </div>
                            </div>
                        )}

                        {(client.address || client.city) && (
                            <div className="flex items-start gap-3 px-2">
                                <MapPin className="w-4 h-4 text-text-tertiary mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">Address</p>
                                    {client.address && <p className="text-sm text-text-secondary font-medium">{client.address}</p>}
                                    <p className="text-xs text-text-tertiary font-medium mt-0.5">
                                        {[client.city, client.state, client.pincode].filter(Boolean).join(", ")}
                                    </p>
                                </div>
                            </div>
                        )}

                        {client.gstin && (
                            <div className="flex items-start gap-3 px-2">
                                <Building2 className="w-4 h-4 text-text-tertiary mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">GSTIN</p>
                                    <p className="text-sm text-text-secondary font-mono font-bold">{client.gstin}</p>
                                </div>
                            </div>
                        )}

                        {client.pan && (
                            <div className="flex items-start gap-3 px-2">
                                <FileText className="w-4 h-4 text-text-tertiary mt-0.5 shrink-0" />
                                <div>
                                    <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">PAN</p>
                                    <p className="text-sm text-text-secondary font-mono font-bold">{client.pan}</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Summary Metric Cards */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-surface rounded-2xl border border-border-base p-5">
                            <p className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-2">Total Invoiced</p>
                            <p className="text-xl font-black text-text-primary">{fmt(metrics.totalInvoiced)}</p>
                        </div>
                        <div className="bg-surface rounded-2xl border border-border-base p-5">
                            <p className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-2">Total Paid</p>
                            <p className="text-xl font-black text-emerald-500">{fmt(metrics.totalPaid)}</p>
                        </div>
                        <div className="col-span-2 bg-surface-highlight rounded-2xl border border-amber-500/30 p-6 shadow-inner">
                            <p className="text-xs font-black tracking-widest text-amber-500 uppercase mb-2">Outstanding Dues</p>
                            <p className="text-3xl font-black text-amber-500 tracking-tight">{fmt(metrics.outstanding)}</p>
                        </div>
                        <div className="col-span-2 bg-surface rounded-2xl border border-border-base p-5">
                            <p className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase mb-2">Total Purchases</p>
                            <p className="text-xl font-black text-text-primary">{fmt(metrics.totalPurchases)}</p>
                        </div>
                    </div>
                </div>

                {/* Right: Tabs */}
                <div className="lg:col-span-2 space-y-4">

                    {/* Tab Bar */}
                    <div className="flex bg-surface-highlight rounded-xl border border-border-base p-1.5 gap-1 overflow-x-auto hide-scroll-indicator">
                        {([
                            { key: "statement" as Tab, label: "Account Statement", icon: TrendingUp, count: undefined },
                            { key: "invoices" as Tab, label: "Invoices", icon: FileText, count: invoices.length },
                            { key: "bills" as Tab, label: "Purchase Bills", icon: ShoppingCart, count: bills.length },
                        ]).map(({ key, label, icon: Icon, count }) => (
                            <button
                                key={key}
                                onClick={() => setTab(key)}
                                className={`flex items-center gap-2 flex-1 justify-center px-4 py-2.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${tab === key ? "bg-text-secondary text-surface shadow-md" : "text-text-tertiary hover:bg-surface hover:text-text-primary"
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                {label}
                                {count !== undefined && (
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${tab === key ? "bg-surface/20 text-surface" : "bg-surface border border-border-base text-text-tertiary"
                                        }`}>{count}</span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Tab Content */}
                    <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">

                        {/* ── Account Statement ── */}
                        {tab === "statement" && (
                            <>
                                {/* Date Range Controls */}
                                <div className="flex items-center justify-between gap-4 p-4 border-b border-border-base bg-surface-highlight flex-wrap">
                                    <div className="flex items-center gap-2 bg-surface border border-border-base rounded-xl px-3 py-1.5">
                                        <Calendar className="w-4 h-4 text-brand-primary" />
                                        <input
                                            type="date" value={startDate}
                                            onChange={e => setStartDate(e.target.value)}
                                            className="bg-transparent text-text-primary text-xs font-bold font-mono focus:outline-none focus:text-brand-primary transition-colors cursor-pointer"
                                        />
                                        <ArrowLeftRight className="w-3 h-3 text-text-tertiary mx-1" />
                                        <input
                                            type="date" value={endDate}
                                            onChange={e => setEndDate(e.target.value)}
                                            className="bg-transparent text-text-primary text-xs font-bold font-mono focus:outline-none focus:text-brand-primary transition-colors cursor-pointer"
                                        />
                                    </div>
                                </div>

                                {ledger.length === 0 ? (
                                    <div className="text-center py-20">
                                        <div className="text-4xl opacity-50 mb-4">📉</div>
                                        <h3 className="text-text-primary font-bold text-lg">No Statement Data</h3>
                                        <p className="text-text-tertiary font-medium text-sm mt-1">Adjust the date range above.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                            <thead>
                                                <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-y border-border-base">
                                                    <th className="text-left px-5 py-3">Date</th>
                                                    <th className="text-left px-5 py-3">Particulars</th>
                                                    <th className="text-right px-5 py-3 text-rose-500">Debit (Rs. )</th>
                                                    <th className="text-right px-5 py-3 text-emerald-500">Credit (Rs. )</th>
                                                    <th className="text-right px-5 py-3 border-l border-border-base">Balance</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {ledger.map((entry, i) => {
                                                    const isDebit = entry.effect === "DEBIT";
                                                    return (
                                                        <tr key={i} className="border-b border-border-base hover:bg-surface-hover transition-colors">
                                                            <td className="px-5 py-4 text-text-secondary font-mono text-xs font-bold whitespace-nowrap">{fmtDate(entry.date)}</td>
                                                            <td className="px-5 py-4">
                                                                <div className="flex items-center gap-2">
                                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-black tracking-widest uppercase ${entry.type === "INVOICE"
                                                                        ? "bg-blue-500/10 text-brand-primary"
                                                                        : entry.type === "PAYMENT"
                                                                            ? "bg-emerald-500/10 text-emerald-500"
                                                                            : "bg-surface border border-border-base text-text-secondary"
                                                                        }`}>{entry.type}</span>
                                                                    {entry.ref && <span className="text-text-primary font-bold text-xs">#{entry.ref}</span>}
                                                                </div>
                                                                {entry.description && (
                                                                    <p className="text-xs text-text-tertiary font-medium mt-1 truncate max-w-[200px]">{entry.description}</p>
                                                                )}
                                                            </td>
                                                            <td className="px-5 py-4 text-right font-mono text-lg">
                                                                {isDebit
                                                                    ? <span className="text-rose-500 font-bold">{entry.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                                                                    : <span className="text-text-tertiary opacity-50">—</span>
                                                                }
                                                            </td>
                                                            <td className="px-5 py-4 text-right font-mono text-lg">
                                                                {!isDebit
                                                                    ? <span className="text-emerald-500 font-bold">{entry.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                                                                    : <span className="text-text-tertiary opacity-50">—</span>
                                                                }
                                                            </td>
                                                            <td className="px-5 py-4 text-right font-mono text-lg border-l border-border-base bg-surface-highlight/30">
                                                                <span className={entry.runningBalance > 0 ? "text-amber-500 font-bold" : "text-emerald-500 font-bold"}>
                                                                    {Math.abs(entry.runningBalance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                                                    {entry.runningBalance !== 0 && (
                                                                        <span className="text-[10px] ml-1 font-black uppercase text-text-tertiary opacity-70">{entry.runningBalance > 0 ? "Dr" : "Cr"}</span>
                                                                    )}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </>
                        )}

                        {/* ── Invoices Tab ── */}
                        {tab === "invoices" && (
                            <>
                                <div className="flex items-center justify-between p-4 border-b border-border-base bg-surface-highlight">
                                    <span className="text-[10px] font-black tracking-widest text-text-tertiary uppercase">Tax Invoices</span>
                                    <button
                                        onClick={() => router.push("/invoices/new")}
                                        className="flex items-center gap-1.5 px-4 py-2 bg-brand-primary text-white rounded-xl text-xs font-bold hover:bg-blue-600 transition-colors shadow-sm"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> New Invoice
                                    </button>
                                </div>

                                {invoices.length === 0 ? (
                                    <div className="text-center py-20">
                                        <div className="text-4xl opacity-50 mb-4">📄</div>
                                        <h3 className="text-text-primary font-bold text-lg">No Invoices</h3>
                                        <p className="text-text-tertiary font-medium text-sm mt-1">Create an invoice from the top right.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                                                    <th className="text-left px-5 py-3">Invoice #</th>
                                                    <th className="text-left px-5 py-3">Date</th>
                                                    <th className="text-right px-5 py-3">Amount</th>
                                                    <th className="text-right px-5 py-3">Balance Due</th>
                                                    <th className="text-left px-5 py-3">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {invoices.map(inv => (
                                                    <tr
                                                        key={inv.id}
                                                        onClick={() => router.push(`/invoices/${inv.id}`)}
                                                        className="border-b border-border-base hover:bg-surface-hover cursor-pointer transition-colors"
                                                    >
                                                        <td className="px-5 py-4 text-brand-primary font-mono text-sm font-bold">{inv.invoiceNumber}</td>
                                                        <td className="px-5 py-4 text-text-secondary font-mono text-xs font-bold">{fmtDate(inv.date)}</td>
                                                        <td className="px-5 py-4 text-right text-text-primary font-mono font-bold text-lg">{fmt(inv.grandTotal)}</td>
                                                        <td className={`px-5 py-4 text-right font-mono font-bold text-lg ${inv.balanceDue > 0 ? "text-amber-500" : "text-text-tertiary"}`}>
                                                            {inv.balanceDue > 0 ? fmt(inv.balanceDue) : "—"}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            <span className={`px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase ${statusClass(inv.status)}`}>
                                                                {inv.status.replace("_", " ")}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </>
                        )}

                        {/* ── Purchase Bills Tab ── */}
                        {tab === "bills" && (
                            <>
                                <div className="p-4 border-b border-border-base bg-surface-highlight">
                                    <span className="text-[10px] font-black tracking-widest text-text-tertiary uppercase">Purchase Bills</span>
                                </div>

                                {bills.length === 0 ? (
                                    <div className="text-center py-20">
                                        <div className="text-4xl opacity-50 mb-4">🛒</div>
                                        <h3 className="text-text-primary font-bold text-lg">No Bills Found</h3>
                                        <p className="text-text-tertiary font-medium text-sm mt-1">Record a purchase bill in the main menu.</p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                                                    <th className="text-left px-5 py-3">Bill #</th>
                                                    <th className="text-left px-5 py-3">Date</th>
                                                    <th className="text-right px-5 py-3">Amount</th>
                                                    <th className="text-right px-5 py-3">Payable</th>
                                                    <th className="text-left px-5 py-3">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {bills.map(bill => (
                                                    <tr
                                                        key={bill.id}
                                                        onClick={() => router.push(`/purchase-bills/${bill.id}`)}
                                                        className="border-b border-border-base hover:bg-surface-hover cursor-pointer transition-colors"
                                                    >
                                                        <td className="px-5 py-4 text-text-primary font-mono text-sm font-bold">{bill.billNumber}</td>
                                                        <td className="px-5 py-4 text-text-secondary font-mono text-xs font-bold">{fmtDate(bill.date)}</td>
                                                        <td className="px-5 py-4 text-right text-text-primary font-mono font-bold text-lg">{fmt(bill.grandTotal)}</td>
                                                        <td className={`px-5 py-4 text-right font-mono font-bold text-lg ${bill.balanceDue > 0 ? "text-rose-500" : "text-text-tertiary"}`}>
                                                            {bill.balanceDue > 0 ? fmt(bill.balanceDue) : "—"}
                                                        </td>
                                                        <td className="px-5 py-4">
                                                            <span className={`px-2 py-1 rounded text-[10px] font-black tracking-widest uppercase ${statusClass(bill.status)}`}>
                                                                {bill.status?.replace("_", " ")}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </>
                        )}

                    </div>
                </div>
            </div>
        </div>
    );
}
