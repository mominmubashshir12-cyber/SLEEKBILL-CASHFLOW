"use client";
import { toast } from "sonner";

import { useEffect, useState, useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
    ArrowDownLeft, ArrowUpRight, Plus, Search, Filter, Calendar,
    Wallet, CreditCard, Smartphone, FileText, ShoppingCart, Tag, ChevronDown, X, ArrowLeftRight
} from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
import { useModal } from '@/app/context/ModalContext';
import SearchableSelect from '@/components/SearchableSelect';
import { API_BASE_URL } from '@/app/lib/api';
import { useFirm } from '@/contexts/FirmContext';

// --- Types ---
type FlowDirection = 'IN' | 'OUT';
type FlowSource = 'MANUAL_INCOME' | 'MANUAL_EXPENSE' | 'INVOICE_PAYMENT' | 'BILL_PAYMENT' | 'TRANSFER' | 'UNKNOWN';

interface UnifiedFlowRecord {
    id: string; // Synthetic ID e.g., 'tx-1' or 'py-2'
    date: Date;
    amount: number;
    direction: FlowDirection;
    source: FlowSource;
    partyName: string | null;
    note: string | null;
    categoryName?: string | null;
    reference?: string | null;
    mode?: string | null;
    rawRecord: any; // Keep original for debugging/linking
    firmName?: string;
    firmCode?: string;
}

interface ChartDataPoint {
    date: string;
    dateObj: Date;
    inflow: number;
    outflow: number;
    net: number;
}

export default function MoneyFlowPage() {
    const { user } = useAuth();
    const { showAlert } = useModal();
    const { currentFirm, isFirmsLoading } = useFirm();
    const [transactions, setTransactions] = useState<any[]>([]);
    const [payments, setPayments] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [persons, setPersons] = useState<any[]>([]);
    const [clients, setClients] = useState<any[]>([]);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [bills, setBills] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // UI states
    const [displayLimit, setDisplayLimit] = useState(50);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterDirection, setFilterDirection] = useState<'ALL' | 'IN' | 'OUT'>('ALL');
    const [filterSource, setFilterSource] = useState<'ALL' | 'INVOICE' | 'BILL' | 'MANUAL' | 'EXPENSE'>('ALL');
    const [sortOrder, setSortOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');
    const [isGlobalView, setIsGlobalView] = useState(false);

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalStep, setModalStep] = useState<1 | 2>(1);
    const [flowType, setFlowType] = useState<'INCOME' | 'EXPENSE' | 'TRANSFER'>('INCOME');

    // Form state
    const [formData, setFormData] = useState({
        amount: '',
        date: new Date().toISOString().split('T')[0],
        personId: null as number | null,
        categoryId: null as number | null,
        mode: 'CASH',
        note: '',
        linkToInvoice: false,
        linkToPurchaseBill: false,
        linkToInvoiceId: null as number | null,
        linkToPurchaseBillId: null as number | null,
    });
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (currentFirm) {
            loadData();
        } else if (!isFirmsLoading) {
            setLoading(false);
        }
    }, [displayLimit, currentFirm, isGlobalView, isFirmsLoading]);

    async function loadData() {
        try {
            setLoading(true);
            const headers = { 'Content-Type': 'application/json' };
            const fid = isGlobalView ? '&firmId=ALL' : (currentFirm?.id ? `&firmId=${currentFirm.id}` : '');
            const firmQuery = isGlobalView ? '?firmId=ALL' : (currentFirm?.id ? `?firmId=${currentFirm.id}` : '');

            const [txRes, pyRes, catRes, pRes, cRes, invRes, billRes] = await Promise.all([
                fetch(`${API_BASE_URL}/transactions?limit=${displayLimit}${fid}`, { headers }),
                fetch(`${API_BASE_URL}/payments?limit=${displayLimit}${fid}`, { headers }),
                fetch(`${API_BASE_URL}/categories`, { headers }),
                fetch(`${API_BASE_URL}/persons`, { headers }),
                fetch(`${API_BASE_URL}/clients${firmQuery}`, { headers }),
                fetch(`${API_BASE_URL}/invoices?status=UNPAID,PARTIALLY_PAID${fid}`, { headers }),
                fetch(`${API_BASE_URL}/purchase-bills?status=UNPAID,PARTIALLY_PAID${fid}`, { headers })
            ]);

            setTransactions(txRes.ok ? await txRes.json() : []);
            setPayments(pyRes.ok ? await pyRes.json() : []);
            setCategories(catRes.ok ? await catRes.json() : []);
            setPersons(pRes.ok ? await pRes.json() : []);
            setClients(cRes.ok ? await cRes.json() : []);
            setInvoices(invRes.ok ? await invRes.json() : []);
            setBills(billRes.ok ? await billRes.json() : []);
        } catch (e) {
            console.error("Failed to load data", e);
            toast.error("Failed to load financial data.");
        } finally {
            setLoading(false);
        }
    }

    // --- Merge & Transform Data ---
    const unifiedFlow = useMemo<UnifiedFlowRecord[]>(() => {
        const flowStore: UnifiedFlowRecord[] = [];

        // 1. Process Transactions
        transactions.forEach(tx => {
            const isOut = tx.txType?.direction === 'OUT';
            const catName = tx.category?.name?.toLowerCase() || '';
            const isExpenseCat = catName.includes('expense') || isOut;
            const isTransferCat = catName.includes('transfer');

            let source: FlowSource = isOut ? 'MANUAL_EXPENSE' : 'MANUAL_INCOME';
            if (isTransferCat) source = 'TRANSFER';

            flowStore.push({
                id: `tx-${tx.id}`,
                date: new Date(tx.date),
                amount: Math.abs(tx.amount),
                direction: isOut ? 'OUT' : 'IN',
                source,
                partyName: tx.person?.name || null,
                note: tx.note,
                categoryName: tx.category?.name,
                reference: null,
                mode: 'CASH', // default for old tx
                rawRecord: tx,
                firmName: tx.firm?.name,
                firmCode: tx.firm?.code
            });
        });

        // 2. Process orphan Payments (not linked to transaction)
        payments.forEach(py => {
            if (py.transactionId) return; // Skip if it has a linked transaction

            const isOut = py.type === 'MADE';
            let source: FlowSource = isOut ? 'BILL_PAYMENT' : 'INVOICE_PAYMENT';

            let ref = py.reference || null;
            if (py.invoice) ref = `INV ${py.invoice.invoiceNumber}`;
            if (py.purchaseBill) ref = `BILL ${py.purchaseBill.billNumber}`;

            flowStore.push({
                id: `py-${py.id}`,
                date: new Date(py.date),
                amount: py.amount,
                direction: isOut ? 'OUT' : 'IN',
                source,
                partyName: py.client?.person?.name || py.client?.companyName || null,
                note: py.note,
                categoryName: null,
                reference: ref,
                mode: py.mode,
                rawRecord: py,
                firmName: py.firm?.name,
                firmCode: py.firm?.code
            });
        });

        // Filter and Sort
        let filtered = flowStore.filter(record => {
            // Direction filter
            if (filterDirection !== 'ALL' && record.direction !== filterDirection) return false;

            // Source filter
            if (filterSource === 'INVOICE' && record.source !== 'INVOICE_PAYMENT') return false;
            if (filterSource === 'BILL' && record.source !== 'BILL_PAYMENT') return false;
            if (filterSource === 'MANUAL' && record.source !== 'MANUAL_INCOME' && record.source !== 'MANUAL_EXPENSE') return false;
            if (filterSource === 'EXPENSE' && record.source !== 'MANUAL_EXPENSE' && record.source !== 'BILL_PAYMENT') return false;

            // Search
            if (searchTerm) {
                const term = searchTerm.toLowerCase();
                const partyMatch = record.partyName?.toLowerCase().includes(term);
                const noteMatch = record.note?.toLowerCase().includes(term);
                const refMatch = record.reference?.toLowerCase().includes(term);
                return partyMatch || noteMatch || refMatch;
            }
            return true;
        });

        // Sort
        filtered.sort((a, b) => {
            if (sortOrder === 'NEWEST') return b.date.getTime() - a.date.getTime();
            return a.date.getTime() - b.date.getTime();
        });

        return filtered;
    }, [transactions, payments, filterDirection, filterSource, searchTerm, sortOrder]);

    // --- Metrics & Grouping ---
    const { chartData, groupedByDate, metrics, firmMetrics } = useMemo(() => {
        const todayStr = new Date().toDateString();
        const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

        let todayNet = 0;
        let mtdIn = 0;
        let mtdOut = 0;

        const dayMap: Record<string, ChartDataPoint> = {};
        const grouping: Record<string, UnifiedFlowRecord[]> = {};
        const fMetrics: Record<string, any> = {};

        unifiedFlow.forEach(record => {
            const d = record.date;
            const dateKey = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            const chartDateKey = d.toISOString().split('T')[0];

            // Metrics
            if (d.toDateString() === todayStr) {
                if (record.direction === 'IN') todayNet += record.amount;
                else todayNet -= record.amount;
            }
            if (d >= startOfMonth) {
                if (record.direction === 'IN') mtdIn += record.amount;
                else mtdOut += record.amount;
            }

            // Firm Metrics calculation
            if (record.firmName) {
                if (!fMetrics[record.firmName]) {
                    fMetrics[record.firmName] = { name: record.firmName, code: record.firmCode || 'F', mtdIn: 0, mtdOut: 0, todayNet: 0, unpaidInvoices: 0, unpaidBills: 0 };
                }
                const fm = fMetrics[record.firmName];
                if (d.toDateString() === todayStr) {
                    if (record.direction === 'IN') fm.todayNet += record.amount;
                    else fm.todayNet -= record.amount;
                }
                if (d >= startOfMonth) {
                    if (record.direction === 'IN') fm.mtdIn += record.amount;
                    else fm.mtdOut += record.amount;
                }
            }

            // Grouping
            if (!grouping[dateKey]) grouping[dateKey] = [];
            grouping[dateKey].push(record);

            // Chart data
            if (!dayMap[chartDateKey]) {
                dayMap[chartDateKey] = { date: chartDateKey, dateObj: new Date(chartDateKey), inflow: 0, outflow: 0, net: 0 };
            }
            if (record.direction === 'IN') dayMap[chartDateKey].inflow += record.amount;
            else dayMap[chartDateKey].outflow += record.amount;

            dayMap[chartDateKey].net = dayMap[chartDateKey].inflow - dayMap[chartDateKey].outflow;
        });

        // Calculate unpaid invoices and bills
        const unpaidInvoices = invoices.reduce((s, inv) => {
            const bal = inv.balanceDue || 0;
            if (inv.firm?.name && fMetrics[inv.firm.name]) fMetrics[inv.firm.name].unpaidInvoices += bal;
            else if (inv.firm?.name) {
                fMetrics[inv.firm.name] = { name: inv.firm.name, code: inv.firm.code || 'F', mtdIn: 0, mtdOut: 0, todayNet: 0, unpaidInvoices: bal, unpaidBills: 0 };
            }
            return s + bal;
        }, 0);

        const unpaidBills = bills.reduce((s, bill) => {
            const bal = bill.balanceDue || 0;
            if (bill.firm?.name && fMetrics[bill.firm.name]) fMetrics[bill.firm.name].unpaidBills += bal;
            else if (bill.firm?.name) {
                fMetrics[bill.firm.name] = { name: bill.firm.name, code: bill.firm.code || 'F', mtdIn: 0, mtdOut: 0, todayNet: 0, unpaidInvoices: 0, unpaidBills: bal };
            }
            return s + bal;
        }, 0);

        // Sort chart data
        const sortedChartData = Object.values(dayMap).sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
        // Limit to 30 days
        const last30Days = sortedChartData.slice(-30);

        return {
            chartData: last30Days,
            groupedByDate: grouping,
            metrics: {
                todayNet, mtdIn, mtdOut, mtdNet: mtdIn - mtdOut, unpaidInvoices, unpaidBills
            },
            firmMetrics: Object.values(fMetrics)
        };
    }, [unifiedFlow, invoices, bills]);

    // --- Modal Handlers ---
    const handleRecordClick = () => {
        setModalStep(1);
        setFormData({
            amount: '',
            date: new Date().toISOString().split('T')[0],
            personId: null,
            categoryId: null,
            mode: 'CASH',
            note: '',
            linkToInvoice: false,
            linkToPurchaseBill: false,
            linkToInvoiceId: null,
            linkToPurchaseBillId: null,
        });
        setIsModalOpen(true);
    };

    const handleFlowTypeSelect = (type: 'INCOME' | 'EXPENSE' | 'TRANSFER') => {
        setFlowType(type);
        setModalStep(2);
    };

    const submitFlow = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const payload = {
                type: flowType,
                amount: Number(formData.amount),
                date: formData.date,
                personId: formData.personId,
                categoryId: formData.categoryId,
                mode: formData.mode,
                note: formData.note,
                linkToInvoiceId: formData.linkToInvoice ? formData.linkToInvoiceId : undefined,
                linkToPurchaseBillId: formData.linkToPurchaseBill ? formData.linkToPurchaseBillId : undefined,
                userId: user?.id,
                firmId: currentFirm?.id,
            };

            const res = await fetch(`${API_BASE_URL}/flow/record`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Request failed');

            setIsModalOpen(false);
            toast.success("Flow recorded successfully!");
            loadData();
        } catch (error: any) {
            toast.error(error.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCreateParty = async (name: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/persons`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            if (res.ok) {
                const newParty = await res.json();
                setPersons([...persons, newParty]);
                setFormData({ ...formData, personId: newParty.id });
                toast.success("Party added successfully");
            } else {
                throw new Error("Failed to create party");
            }
        } catch (e: any) {
            toast.error(e.message);
        }
    };

    const handleCreateCategory = async (name: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/categories`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name })
            });
            if (res.ok) {
                const newCategory = await res.json();
                setCategories([...categories, newCategory]);
                setFormData({ ...formData, categoryId: newCategory.id });
                toast.success("Category added successfully");
            } else {
                throw new Error("Failed to create category");
            }
        } catch (e: any) {
            toast.error(e.message);
        }
    };

    // Helper formatting
    const getSourceBadge = (source: FlowSource) => {
        switch (source) {
            case 'INVOICE_PAYMENT': return <span className="text-[10px] bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">INVOICE</span>;
            case 'BILL_PAYMENT': return <span className="text-[10px] bg-orange-500/20 text-orange-400 border border-orange-500/30 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">BILL</span>;
            case 'MANUAL_EXPENSE': return <span className="text-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">EXPENSE</span>;
            case 'MANUAL_INCOME': return <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">INCOME</span>;
            case 'TRANSFER': return <span className="text-[10px] bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">TRANSFER</span>;
            default: return <span className="text-[10px] bg-gray-500/20 text-gray-400 border border-gray-500/30 px-2 py-0.5 rounded-full uppercase font-bold tracking-wider">CASH</span>;
        }
    };

    const getModeIcon = (mode: string) => {
        switch (mode) {
            case 'BANK': return <CreditCard className="w-3 h-3" />;
            case 'UPI': return <Smartphone className="w-3 h-3" />;
            case 'CASH': default: return <Wallet className="w-3 h-3" />;
        }
    };

    // Party options (merge persons and clients)
    const partyOptions = persons.map(p => ({ id: p.id, name: p.name }));

    return (
        <div className="p-4 md:p-8 space-y-8 max-w-[1400px] mx-auto pb-24 text-text-primary font-sans antialiased">

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-text-primary drop-shadow-sm">MONEY FLOW</h1>
                    <div className="flex items-center gap-3 mt-1">
                        <p className="text-xs tracking-wider text-text-tertiary font-medium uppercase">Unified Financial Stream</p>
                        <div className="w-px h-3 bg-border-base" />
                        <button
                            onClick={() => setIsGlobalView(!isGlobalView)}
                            className={`text-[10px] font-bold px-2 py-0.5 border rounded uppercase tracking-widest transition-colors ${isGlobalView ? 'bg-brand-primary/20 text-brand-primary border-brand-primary/50' : 'bg-surface hover:bg-surface-hover text-text-secondary border-border-base'}`}
                        >
                            {isGlobalView ? 'Global View Active' : 'Enable Global View'}
                        </button>
                    </div>
                </div>
                <button
                    onClick={handleRecordClick}
                    className="bg-brand-emerald hover:bg-emerald-400 text-black px-6 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-[0_8px_20px_rgba(16,185,129,0.3)] transition-all active:scale-95 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Record Flow
                </button>
            </div>

            {/* Pulse Strip */}
            <div className="flex gap-4 overflow-x-auto pb-2 custom-scrollbar hide-scroll-indicator">
                <div className={`flex-shrink-0 min-w-[140px] px-5 py-3 rounded-2xl bg-surface border border-border-base shadow-inner ${metrics.todayNet >= 0 ? 'border-b-2 border-b-emerald-500/50' : 'border-b-2 border-b-rose-500/50'}`}>
                    <div className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1">💰 Today's Net</div>
                    <div className={`text-xl font-black ${metrics.todayNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {metrics.todayNet >= 0 ? '+' : ''}₹{Math.abs(metrics.todayNet).toLocaleString('en-IN')}
                    </div>
                </div>
                <div className="flex-shrink-0 min-w-[140px] px-5 py-3 rounded-2xl bg-surface border border-border-base border-b-2 border-b-emerald-500/50">
                    <div className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1">📥 Received (MTD)</div>
                    <div className="text-xl font-black text-emerald-400">₹{metrics.mtdIn.toLocaleString('en-IN')}</div>
                </div>
                <div className="flex-shrink-0 min-w-[140px] px-5 py-3 rounded-2xl bg-surface border border-border-base border-b-2 border-b-rose-500/50">
                    <div className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1">📤 Paid Out (MTD)</div>
                    <div className="text-xl font-black text-rose-400">₹{metrics.mtdOut.toLocaleString('en-IN')}</div>
                </div>
                <div className={`flex-shrink-0 min-w-[140px] px-5 py-3 rounded-2xl bg-surface border border-border-base ${metrics.mtdNet >= 0 ? 'border-b-2 border-b-emerald-500/50' : 'border-b-2 border-b-rose-500/50'}`}>
                    <div className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1">⚡ Net (MTD)</div>
                    <div className={`text-xl font-black ${metrics.mtdNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {metrics.mtdNet >= 0 ? '+' : ''}₹{Math.abs(metrics.mtdNet).toLocaleString('en-IN')}
                    </div>
                </div>
                <div className="flex-shrink-0 min-w-[140px] px-5 py-3 rounded-2xl bg-surface border border-blue-500/20 border-b-2 border-b-blue-500/50">
                    <div className="text-[10px] font-bold text-blue-500 uppercase tracking-widest mb-1">📊 Invoiced</div>
                    <div className="text-xl font-black text-blue-400">₹{metrics.unpaidInvoices.toLocaleString('en-IN')}</div>
                </div>
                <div className="flex-shrink-0 min-w-[140px] px-5 py-3 rounded-2xl bg-surface border border-orange-500/20 border-b-2 border-b-orange-500/50">
                    <div className="text-[10px] font-bold text-orange-500 uppercase tracking-widest mb-1">🏷️ Payables</div>
                    <div className="text-xl font-black text-orange-400">₹{metrics.unpaidBills.toLocaleString('en-IN')}</div>
                </div>
            </div>

            {/* Firm Breakdown Strip (Only in Global View) */}
            {isGlobalView && firmMetrics.length > 0 && (
                <div className="space-y-3">
                    <div className="text-[10px] font-bold text-brand-primary uppercase tracking-widest px-1">Global Breakdown by Firm</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {firmMetrics.map((fm: any) => (
                            <div key={fm.name} className="p-4 rounded-2xl bg-surface border border-border-base shadow-sm">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-black text-xs border border-emerald-500/20">
                                            {fm.code}
                                        </div>
                                        <div className="font-bold text-text-primary tracking-tight">{fm.name}</div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[10px] text-text-tertiary uppercase font-bold tracking-widest">Today's Net</div>
                                        <div className={`font-black tracking-tight ${fm.todayNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                            {fm.todayNet >= 0 ? '+' : ''}₹{Math.abs(fm.todayNet).toLocaleString('en-IN')}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-dashed border-border-base">
                                    <div>
                                        <div className="text-[10px] text-text-tertiary uppercase font-bold tracking-widest mb-1">MTD Cashflow</div>
                                        <div className="flex items-center gap-3">
                                            <div className="text-sm font-bold text-emerald-400">+₹{fm.mtdIn.toLocaleString('en-IN')}</div>
                                            <div className="text-sm font-bold text-rose-400">-₹{fm.mtdOut.toLocaleString('en-IN')}</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-[10px] text-text-tertiary uppercase font-bold tracking-widest mb-1">Unpaid Dues</div>
                                        <div className="flex items-center justify-end gap-3">
                                            <div className="text-sm font-bold text-blue-400" title="Unpaid Invoices">₹{fm.unpaidInvoices.toLocaleString('en-IN')}</div>
                                            <div className="text-sm font-bold text-orange-400" title="Unpaid Bills">₹{fm.unpaidBills.toLocaleString('en-IN')}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Flow Visualizer */}
            <div className="bg-surface border border-border-base rounded-2xl p-6 h-[260px]">
                <div className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-4">Flow Visualizer (Last 30 Days)</div>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                            <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <XAxis
                            dataKey="date"
                            tick={{ fill: '#6b7280', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(val) => new Date(val).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        />
                        <YAxis
                            tick={{ fill: '#6b7280', fontSize: 10 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(val) => `₹${(val / 1000)}k`}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: 'var(--color-surface)', borderColor: 'var(--color-border-base)', borderRadius: '12px', fontSize: '12px', color: 'var(--color-text-primary)' }}
                            formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, '']}
                        />
                        {/* Reference line at 0 */}
                        <Area type="monotone" dataKey="inflow" stroke="#10b981" fillOpacity={1} fill="url(#colorIn)" strokeWidth={2} />
                        <Area type="monotone" dataKey="outflow" stroke="#ef4444" fillOpacity={1} fill="url(#colorOut)" strokeWidth={2} />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            {/* Filter Bar */}
            <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                    <button onClick={() => setFilterDirection('ALL')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterDirection === 'ALL' ? 'bg-text-primary text-app-bg border-text-primary' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>All</button>
                    <button onClick={() => setFilterDirection('IN')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterDirection === 'IN' ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/50' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>Inflow</button>
                    <button onClick={() => setFilterDirection('OUT')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterDirection === 'OUT' ? 'bg-rose-500/20 text-rose-500 border-rose-500/50' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>Outflow</button>
                    <div className="w-px h-6 bg-border-base self-center mx-1"></div>
                    <button onClick={() => setFilterSource('ALL')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterSource === 'ALL' ? 'bg-text-secondary text-surface border-text-secondary' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>All Sources</button>
                    <button onClick={() => setFilterSource('INVOICE')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterSource === 'INVOICE' ? 'bg-blue-500/20 text-blue-500 border-blue-500/50' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>Invoices</button>
                    <button onClick={() => setFilterSource('BILL')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterSource === 'BILL' ? 'bg-orange-500/20 text-orange-500 border-orange-500/50' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>Bills</button>
                    <button onClick={() => setFilterSource('EXPENSE')} className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${filterSource === 'EXPENSE' ? 'bg-rose-500/20 text-rose-500 border-rose-500/50' : 'bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary'}`}>Expenses</button>
                </div>
                <div className="flex gap-4">
                    <div className="flex-1 relative">
                        <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary" />
                        <input
                            type="text"
                            placeholder="Search party, notes, reference..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-surface-highlight border border-border-base rounded-xl pl-10 pr-4 py-3 text-sm text-text-primary focus:bg-surface focus:border-brand-primary outline-none transition-all placeholder:text-text-tertiary"
                        />
                    </div>
                </div>
            </div>

            {/* Unified Stream */}
            <div className="space-y-12">
                {Object.keys(groupedByDate).length === 0 ? (
                    <div className="p-20 text-center border border-dashed border-border-base rounded-3xl">
                        <div className="text-4xl mb-4 opacity-50">🌊</div>
                        <h3 className="text-text-primary font-bold text-lg mb-1">STREAM EMPTY</h3>
                        <p className="text-text-tertiary text-sm">No money flows match the current filters.</p>
                    </div>
                ) : (
                    Object.entries(groupedByDate).map(([dateStr, records]) => {
                        const dayIn = records.filter(r => r.direction === 'IN').reduce((s, r) => s + r.amount, 0);
                        const dayOut = records.filter(r => r.direction === 'OUT').reduce((s, r) => s + r.amount, 0);
                        return (
                            <div key={dateStr} className="space-y-4">
                                {/* Date Group Header */}
                                <div className="flex items-center gap-4 py-2">
                                    <div className="text-xs font-bold tracking-widest text-emerald-500 uppercase">
                                        {dateStr}
                                    </div>
                                    <div className="flex-1 h-px bg-border-base" />
                                    <div className="text-[10px] font-medium text-text-tertiary uppercase tracking-widest">
                                        <span className="text-emerald-500/80">+₹{dayIn.toLocaleString('en-IN')}</span>
                                        <span className="mx-2">/</span>
                                        <span className="text-rose-500/80">-₹{dayOut.toLocaleString('en-IN')}</span>
                                    </div>
                                </div>

                                {/* Flow Cards */}
                                <div className="space-y-3">
                                    {records.map(record => (
                                        <div key={record.id} className={`flex items-center gap-4 p-4 rounded-xl bg-surface border border-border-base hover:bg-surface-hover hover:-translate-y-[1px] transition-all duration-200 ${record.direction === 'IN' ? 'border-l-2 border-l-emerald-500/50' : 'border-l-2 border-l-rose-500/50'}`}>

                                            {/* Icon */}
                                            <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${record.direction === 'IN' ? 'bg-emerald-500/10' : 'bg-rose-500/10'}`}>
                                                {record.direction === 'IN'
                                                    ? <ArrowDownLeft className="w-5 h-5 text-emerald-400" />
                                                    : <ArrowUpRight className="w-5 h-5 text-rose-400" />
                                                }
                                            </div>

                                            {/* Info */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-bold text-text-primary truncate text-base">{record.partyName || 'Unknown Party'}</span>
                                                    {getSourceBadge(record.source)}
                                                    {isGlobalView && record.firmName && (
                                                        <span className="text-[9px] bg-purple-500/10 text-purple-400 border border-purple-500/20 px-1.5 py-0.5 rounded cursor-help uppercase font-black tracking-widest" title={`Belongs to ${record.firmName}`}>
                                                            {record.firmCode || 'FIRM'}
                                                        </span>
                                                    )}
                                                </div>
                                                {record.note ? (
                                                    <div className="text-xs text-text-tertiary font-medium truncate">{record.note}</div>
                                                ) : record.reference ? (
                                                    <div className="text-xs text-text-tertiary font-medium truncate">{record.reference}</div>
                                                ) : <div className="text-xs text-text-tertiary/70 font-medium italic">No note attached</div>}

                                                <div className="flex items-center gap-2 mt-1.5">
                                                    {record.categoryName && (
                                                        <span className="text-[10px] text-text-tertiary flex items-center gap-1 uppercase tracking-widest font-bold">
                                                            <Tag className="w-3 h-3" /> {record.categoryName}
                                                        </span>
                                                    )}
                                                    {record.reference && record.categoryName && <span className="text-text-secondary">•</span>}
                                                    {record.reference && (
                                                        <span className="text-[10px] text-blue-500 hover:text-blue-400 font-bold uppercase tracking-widest cursor-pointer">
                                                            {record.reference}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Amount */}
                                            <div className="text-right">
                                                <div className={`text-xl font-bold font-mono tracking-tight ${record.direction === 'IN' ? 'text-emerald-500' : 'text-rose-500'}`}>
                                                    {record.direction === 'IN' ? '+' : '-'}₹{record.amount.toLocaleString('en-IN')}
                                                </div>
                                                <div className="flex items-center justify-end gap-1 mt-1 text-text-secondary w-full max-w-[150px] uppercase tracking-widest font-bold text-[10px] truncate">
                                                    {getModeIcon(record.mode || 'CASH')}
                                                    <span className="truncate">{record.mode || 'CASH'}</span>
                                                    <span className="mx-1 opacity-50 flex-shrink-0">•</span>
                                                    <span className="flex-shrink-0">{record.date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {hasMoreData && (
                <div className="flex justify-center pt-8">
                    <button
                        onClick={() => setDisplayLimit(p => p + 50)}
                        className="bg-surface hover:bg-surface-hover border border-border-base text-text-secondary hover:text-text-primary px-8 py-3 rounded-full text-xs font-bold uppercase tracking-widest transition-all"
                    >
                        Load More Flow
                    </button>
                </div>
            )}

            {/* RECORD FLOW SMART MODAL */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in-95 duration-200">
                    <div className="bg-surface border border-border-base rounded-[2rem] w-full max-w-xl shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="p-6 border-b border-border-base flex items-center justify-between flex-shrink-0">
                            <div>
                                <h2 className="text-2xl font-black text-text-primary tracking-tight">Record Flow</h2>
                                <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mt-1">
                                    {modalStep === 1 ? 'Step 1: Select Type' : `Step 2: Details (${flowType})`}
                                </p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="p-2 bg-surface-highlight hover:bg-surface-hover rounded-full text-text-secondary hover:text-text-primary transition-all">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-8 overflow-y-auto custom-scrollbar flex-1">
                            {modalStep === 1 ? (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full">
                                    <button onClick={() => handleFlowTypeSelect('INCOME')} className="group flex flex-col items-center justify-center gap-4 p-8 bg-surface-highlight hover:bg-emerald-500/10 border border-border-base hover:border-emerald-500/50 rounded-3xl transition-all">
                                        <div className="w-16 h-16 bg-emerald-500/10 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                            <ArrowDownLeft className="w-8 h-8 text-emerald-500" />
                                        </div>
                                        <div className="text-center">
                                            <h3 className="text-lg font-black text-text-primary mb-1">INCOME</h3>
                                            <p className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider">Cash / Sales</p>
                                        </div>
                                    </button>

                                    <button onClick={() => handleFlowTypeSelect('EXPENSE')} className="group flex flex-col items-center justify-center gap-4 p-8 bg-surface-highlight hover:bg-rose-500/10 border border-border-base hover:border-rose-500/50 rounded-3xl transition-all">
                                        <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                            <ArrowUpRight className="w-8 h-8 text-rose-500" />
                                        </div>
                                        <div className="text-center">
                                            <h3 className="text-lg font-black text-text-primary mb-1">EXPENSE</h3>
                                            <p className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider">Payment / Buy</p>
                                        </div>
                                    </button>

                                    <button onClick={() => handleFlowTypeSelect('TRANSFER')} className="group flex flex-col items-center justify-center gap-4 p-8 bg-surface-highlight hover:bg-purple-500/10 border border-border-base hover:border-purple-500/50 rounded-3xl transition-all">
                                        <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                            <ArrowLeftRight className="w-8 h-8 text-purple-500" />
                                        </div>
                                        <div className="text-center">
                                            <h3 className="text-lg font-black text-text-primary mb-1">TRANSFER</h3>
                                            <p className="text-[10px] uppercase font-bold text-text-tertiary tracking-wider">Bank ↔ Cash</p>
                                        </div>
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={submitFlow} className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-text-tertiary tracking-widest pl-1">Amount *</label>
                                            <input
                                                type="number" step="0.01" required
                                                className={`w-full bg-surface-highlight border ${flowType === 'INCOME' ? 'focus:border-emerald-500' : flowType === 'EXPENSE' ? 'focus:border-rose-500' : 'focus:border-purple-500'} border-border-base rounded-2xl px-4 py-3 text-2xl font-mono font-bold text-text-primary outline-none transition-colors`}
                                                value={formData.amount} onChange={e => setFormData({ ...formData, amount: e.target.value })}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-text-tertiary tracking-widest pl-1">Date *</label>
                                            <input
                                                type="date" required
                                                className={`w-full bg-surface-highlight border ${flowType === 'INCOME' ? 'focus:border-emerald-500' : flowType === 'EXPENSE' ? 'focus:border-rose-500' : 'focus:border-purple-500'} border-border-base rounded-2xl px-4 py-3 text-text-primary font-medium outline-none transition-colors h-[58px]`}
                                                value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    {flowType !== 'TRANSFER' && (
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase text-text-tertiary tracking-widest pl-1">Party *</label>
                                                <SearchableSelect
                                                    options={partyOptions}
                                                    value={formData.personId}
                                                    onChange={(val) => setFormData({ ...formData, personId: val ? Number(val) : null })}
                                                    placeholder="Select Party..."
                                                    allowCreate={true}
                                                    onCreateNew={handleCreateParty}
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-[10px] font-black uppercase text-text-tertiary tracking-widest pl-1">Category</label>
                                                <SearchableSelect
                                                    options={categories}
                                                    value={formData.categoryId}
                                                    onChange={(val) => setFormData({ ...formData, categoryId: val ? Number(val) : null })}
                                                    placeholder="Select Category..."
                                                    allowCreate={true}
                                                    onCreateNew={handleCreateCategory}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {/* Smart Linking features based on type */}
                                    {flowType === 'INCOME' && (
                                        <div className="p-4 bg-surface-highlight rounded-2xl border border-border-base space-y-4">
                                            <label className="flex items-center gap-3 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    className="w-4 h-4 rounded-md appearance-none border border-border-base checked:bg-brand-primary checked:border-brand-primary transition-all cursor-pointer relative after:content-['✓'] after:absolute after:text-white after:text-[10px] items-center justify-center flex after:leading-none"
                                                    checked={formData.linkToInvoice}
                                                    onChange={(e) => setFormData({ ...formData, linkToInvoice: e.target.checked })}
                                                />
                                                <span className="text-sm font-bold text-text-primary">Link to Invoice Payment?</span>
                                            </label>

                                            {formData.linkToInvoice && (
                                                <div className="animate-in fade-in slide-in-from-top-2">
                                                    <select
                                                        className="w-full bg-surface border focus:border-brand-primary border-border-base rounded-xl px-4 py-3 text-sm text-text-primary outline-none transition-colors appearance-none"
                                                        value={formData.linkToInvoiceId || ''}
                                                        onChange={e => setFormData({ ...formData, linkToInvoiceId: e.target.value ? Number(e.target.value) : null })}
                                                        required={formData.linkToInvoice}
                                                    >
                                                        <option value="">-- Select Unpaid Invoice --</option>
                                                        {invoices
                                                            .filter(i => !formData.personId || i.client?.personId === formData.personId)
                                                            .map(inv => (
                                                                <option key={inv.id} value={inv.id}>
                                                                    {inv.invoiceNumber} • Bal: ₹{inv.balanceDue} • {inv.client?.companyName}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {flowType === 'EXPENSE' && (
                                        <div className="p-4 bg-surface-highlight rounded-2xl border border-border-base space-y-4">
                                            <label className="flex items-center gap-3 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    className="w-4 h-4 rounded-md appearance-none border border-border-base checked:bg-orange-500 checked:border-orange-500 transition-all flex items-center justify-center cursor-pointer relative after:content-['✓'] after:absolute after:text-white after:text-[10px] after:leading-none"
                                                    checked={formData.linkToPurchaseBill}
                                                    onChange={(e) => setFormData({ ...formData, linkToPurchaseBill: e.target.checked })}
                                                />
                                                <span className="text-sm font-bold text-text-primary">Link to Purchase Bill Payment?</span>
                                            </label>

                                            {formData.linkToPurchaseBill && (
                                                <div className="animate-in fade-in slide-in-from-top-2">
                                                    <select
                                                        className="w-full bg-surface border focus:border-orange-500 border-border-base rounded-xl px-4 py-3 text-sm text-text-primary outline-none transition-colors appearance-none"
                                                        value={formData.linkToPurchaseBillId || ''}
                                                        onChange={e => setFormData({ ...formData, linkToPurchaseBillId: e.target.value ? Number(e.target.value) : null })}
                                                        required={formData.linkToPurchaseBill}
                                                    >
                                                        <option value="">-- Select Unpaid Bill --</option>
                                                        {bills
                                                            .filter(b => !formData.personId || b.client?.personId === formData.personId)
                                                            .map(b => (
                                                                <option key={b.id} value={b.id}>
                                                                    {b.billNumber} • Bal: ₹{b.balanceDue} • {b.client?.companyName}
                                                                </option>
                                                            ))}
                                                    </select>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-text-tertiary tracking-widest pl-1">Payment Mode</label>
                                            <SearchableSelect
                                                options={[
                                                    { id: 'CASH', name: '💵 Cash' },
                                                    { id: 'BANK', name: '💳 Bank Transfer' },
                                                    { id: 'UPI', name: '📱 UPI' },
                                                    { id: 'CHEQUE', name: '📝 Cheque' }
                                                ]}
                                                value={formData.mode}
                                                onChange={(val) => setFormData({ ...formData, mode: val as string })}
                                                placeholder="Select Mode..."
                                                searchable={false}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-[10px] font-black uppercase text-text-tertiary tracking-widest pl-1">Notes / Reference</label>
                                            <input
                                                type="text" placeholder="Optional notes..."
                                                className="w-full bg-surface-highlight border focus:border-brand-primary border-border-base rounded-xl px-4 py-3 text-sm text-text-primary outline-none transition-colors h-[46px]"
                                                value={formData.note} onChange={e => setFormData({ ...formData, note: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex gap-4 pt-4 mt-4 border-t border-border-base">
                                        <button
                                            type="button"
                                            onClick={() => setModalStep(1)}
                                            className="px-6 py-4 rounded-2xl bg-surface hover:bg-surface-hover border border-border-base text-text-secondary font-bold text-xs uppercase tracking-widest transition-all"
                                        >
                                            Back
                                        </button>
                                        <button
                                            type="submit" disabled={isSubmitting}
                                            className={`flex-1 py-4 rounded-2xl text-white font-black text-xs uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 ${flowType === 'INCOME' ? 'bg-emerald-500 hover:bg-emerald-400 shadow-[0_8px_20px_rgba(16,185,129,0.3)]' : flowType === 'EXPENSE' ? 'bg-rose-500 hover:bg-rose-400 shadow-[0_8px_20px_rgba(244,63,94,0.3)]' : 'bg-brand-primary hover:bg-blue-400 shadow-[0_8px_20px_rgba(59,130,246,0.3)]'}`}
                                        >
                                            {isSubmitting ? 'Recording...' : 'CONFIRM FLOW'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

const hasMoreData = true; // Temporary
