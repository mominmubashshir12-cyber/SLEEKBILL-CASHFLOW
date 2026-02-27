"use client";

import { useEffect, useState, useCallback } from 'react';
import {
    fetchTransactions, fetchTxTypes, fetchCategories, fetchPersons, API_BASE_URL,
    type Transaction, type TxType, type Category, type Person
} from '@/app/lib/api';
import { createTransaction, updateTransaction, deleteTransaction, type TransactionInput } from '@/app/lib/api-mutations';
import { useAuth } from '@/app/context/AuthContext';
import SearchableSelect from '@/components/SearchableSelect';
import { Plus, Edit3, Trash2, ArrowUpRight, ArrowDownLeft, Filter, Search, X, AlertTriangle, Undo2, ShieldAlert, Clock } from 'lucide-react';

// Undo Toast Type
interface UndoToast {
    id: number;
    transaction: Transaction;
    timeLeft: number;
}

export default function TransactionsPage() {
    const { user } = useAuth();
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [txTypes, setTxTypes] = useState<TxType[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [persons, setPersons] = useState<Person[]>([]);

    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingTx, setEditingTx] = useState<Transaction | null>(null);
    const [displayLimit, setDisplayLimit] = useState(100);

    // Delete confirmation state
    const [deleteConfirmTx, setDeleteConfirmTx] = useState<Transaction | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Undo toast state
    const [undoToasts, setUndoToasts] = useState<UndoToast[]>([]);

    const [formData, setFormData] = useState<TransactionInput>({
        date: new Date().toISOString().split('T')[0],
        amount: 0,
        txTypeId: 0,
        categoryId: null,
        personId: null,
        note: '',
        userId: undefined
    });

    const [sortOrder, setSortOrder] = useState<'date-desc' | 'date-asc' | 'amt-desc' | 'amt-asc'>('date-desc');

    useEffect(() => { loadData(); }, [user, displayLimit]);

    async function loadData() {
        try {
            setLoading(true);
            const [txData, types, cats, ppl] = await Promise.all([
                fetchTransactions({ limit: displayLimit }),
                fetchTxTypes(),
                fetchCategories(),
                fetchPersons()
            ]);
            setTransactions(txData);
            setTxTypes(types);
            setCategories(cats);
            setPersons(ppl);
            if (types.length > 0 && formData.txTypeId === 0) setFormData(prev => ({ ...prev, txTypeId: types[0].id }));
        } catch (e) { console.error(e); } finally { setLoading(false); }
    }

    const openNewModal = () => {
        setEditingTx(null);
        setFormData({
            date: new Date().toISOString().split('T')[0],
            amount: 0,
            txTypeId: txTypes.length > 0 ? txTypes[0].id : 0,
            categoryId: null,
            personId: null,
            note: '',
            userId: user ? Number(user.id) : undefined,
        });
        setIsModalOpen(true);
    };

    const openEditModal = (tx: Transaction) => {
        setEditingTx(tx);
        setFormData({
            date: new Date(tx.date).toISOString().split('T')[0],
            amount: Math.abs(tx.amount),
            txTypeId: tx.txType.id,
            categoryId: tx.category?.id || null,
            personId: tx.person?.id || null,
            note: tx.note || '',
            userId: user ? Number(user.id) : undefined,
        });
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.categoryId || !formData.personId) { alert("Fields required"); return; }
        try {
            const payload = { ...formData, amount: Number(formData.amount), userId: user ? Number(user.id) : 1 };
            if (editingTx) await updateTransaction(editingTx.id, payload);
            else await createTransaction(payload);
            setIsModalOpen(false);
            loadData();
        } catch (error: any) { alert(error.message); }
    };

    // Opens the delete confirmation modal
    const openDeleteConfirm = (tx: Transaction) => {
        setDeleteConfirmTx(tx);
    };

    // Actually performs the delete after confirmation
    const confirmDelete = async () => {
        if (!deleteConfirmTx) return;
        setIsDeleting(true);
        try {
            await deleteTransaction(deleteConfirmTx.id);

            // Add undo toast
            const toastId = Date.now();
            setUndoToasts(prev => [...prev, {
                id: toastId,
                transaction: deleteConfirmTx,
                timeLeft: 8
            }]);

            // Start countdown
            const interval = setInterval(() => {
                setUndoToasts(prev => {
                    const updated = prev.map(t =>
                        t.id === toastId ? { ...t, timeLeft: t.timeLeft - 1 } : t
                    ).filter(t => t.timeLeft > 0);
                    if (updated.length < prev.length || updated.find(t => t.id === toastId)?.timeLeft === 0) {
                        clearInterval(interval);
                    }
                    return updated.filter(t => t.timeLeft > 0);
                });
            }, 1000);

            setDeleteConfirmTx(null);
            loadData();
        } catch (error) {
            alert(error);
        } finally {
            setIsDeleting(false);
        }
    };

    // Undo a delete (recreate the transaction)
    const handleUndo = async (toast: UndoToast) => {
        try {
            const tx = toast.transaction;
            await createTransaction({
                date: new Date(tx.date).toISOString().split('T')[0],
                amount: tx.amount,
                txTypeId: tx.txType.id,
                categoryId: tx.category?.id || null,
                personId: tx.person?.id || null,
                note: tx.note || '',
                userId: (tx.user as any)?.id || (user as any)?.id ? Number((user as any)?.id) : 1
            });
            // Remove toast
            setUndoToasts(prev => prev.filter(t => t.id !== toast.id));
            loadData();
        } catch (e) {
            alert("Failed to restore transaction");
        }
    };

    const sortedTransactions = [...transactions].sort((a, b) => {
        if (sortOrder === 'date-desc') return new Date(b.date).getTime() - new Date(a.date).getTime();
        if (sortOrder === 'date-asc') return new Date(a.date).getTime() - new Date(b.date).getTime();
        if (sortOrder === 'amt-desc') return Math.abs(b.amount) - Math.abs(a.amount);
        if (sortOrder === 'amt-asc') return Math.abs(a.amount) - Math.abs(b.amount);
        return 0;
    });

    const groupedTransactions = sortedTransactions.reduce((groups, tx) => {
        const date = new Date(tx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        if (!groups[date]) groups[date] = [];
        groups[date].push(tx);
        return groups;
    }, {} as Record<string, Transaction[]>);

    return (
        <div className="p-8 space-y-10 max-w-6xl mx-auto pb-24 scrollbar-hide">
            {/* Action Bar */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-4xl font-black text-text-primary tracking-tighter">LEDGER FEED</h1>
                    <p className="text-text-secondary font-medium mt-1 uppercase text-[10px] tracking-[0.2em]">Transaction Management Portal</p>
                </div>
                <div className="flex gap-4">
                    <div className="relative group">
                        <div className="glass px-4 py-2 rounded-2xl flex items-center gap-2 cursor-pointer hover:bg-white/5 transition-colors">
                            <Filter className="w-4 h-4 text-text-tertiary" />
                            <select
                                value={sortOrder}
                                onChange={(e) => setSortOrder(e.target.value as any)}
                                className="bg-transparent text-[10px] font-black text-text-tertiary uppercase tracking-widest outline-none appearance-none cursor-pointer min-w-[120px]"
                            >
                                <option value="date-desc">Newest First</option>
                                <option value="date-asc">Oldest First</option>
                                <option value="amt-desc">Highest Amount</option>
                                <option value="amt-asc">Lowest Amount</option>
                            </select>
                        </div>
                    </div>
                    <button
                        onClick={openNewModal}
                        className="bg-brand-primary hover:bg-brand-hover text-white px-8 py-4 rounded-[20px] font-black text-xs uppercase tracking-widest shadow-lg shadow-brand-primary/20 transition-all transform active:scale-95 flex items-center gap-3"
                    >
                        <Plus className="w-5 h-5" />
                        Initialize Record
                    </button>
                </div>
            </header>

            {/* List Engine */}
            <div className="space-y-12">
                {Object.keys(groupedTransactions).length === 0 ? (
                    <div className="p-24 text-center glass rounded-[40px] border-dashed">
                        <div className="text-6xl mb-6 opacity-20">📂</div>
                        <h3 className="text-text-primary font-black text-xl mb-2">ARCHIVE EMPTY</h3>
                        <p className="text-text-tertiary">No financial nodes have been transmitted to the system yet.</p>
                    </div>
                ) : (
                    Object.entries(groupedTransactions).map(([date, txs]) => (
                        <div key={date} className="relative">
                            <h3 className="sticky top-0 z-10 py-4 text-[10px] font-black text-brand-primary uppercase tracking-[0.4em] bg-app-bg/80 backdrop-blur-md mb-4 flex items-center gap-4">
                                <span>{date}</span>
                                <div className="h-px flex-1 bg-gradient-to-r from-brand-primary/20 to-transparent" />
                            </h3>

                            <div className="card-premium rounded-[32px] overflow-hidden">
                                {txs.map((tx, index) => (
                                    <div
                                        key={tx.id}
                                        className={`group flex items-center justify-between p-6 hover:bg-white/[0.03] transition-all duration-300
                                            ${index !== txs.length - 1 ? 'border-b border-white/[0.03]' : ''}`}
                                    >
                                        <div className="flex items-center gap-6 flex-1">
                                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform
                                                ${tx.txType.direction === 'IN' ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-rose/10 text-brand-rose'}`}>
                                                {tx.txType.direction === 'IN' ? <ArrowUpRight className="w-6 h-6" /> : <ArrowDownLeft className="w-6 h-6" />}
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-3">
                                                    <span className="font-bold text-text-primary text-lg tracking-tight truncate">{tx.person?.name}</span>
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest border
                                                        ${tx.txType.direction === 'IN' ? 'border-brand-emerald/30 text-brand-emerald bg-brand-emerald/5' : 'border-brand-rose/30 text-brand-rose bg-brand-rose/5'}`}>
                                                        {tx.txType.name}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-3 text-xs text-text-tertiary mt-1 font-semibold uppercase tracking-wider">
                                                    <span>{tx.category?.name}</span>
                                                    {tx.user?.username && (
                                                        <>
                                                            <span className="opacity-30">•</span>
                                                            <span className="text-text-secondary flex items-center gap-1" title="Logger">
                                                                <span className="text-[8px] bg-surface-highlight border border-border-base px-1.5 py-0.5 rounded text-text-tertiary">BY</span>
                                                                {tx.user.username}
                                                            </span>
                                                        </>
                                                    )}
                                                    {tx.note && <><span className="opacity-30">•</span><span className="normal-case italic font-medium truncate max-w-[250px]">{tx.note}</span></>}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-8">
                                            <div className={`text-right font-black text-xl tabular-nums tracking-tighter
                                                ${tx.signedAmount >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                                                {tx.signedAmount >= 0 ? '+' : '−'}₹{Math.abs(tx.amount).toLocaleString('en-IN')}
                                            </div>

                                            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100">
                                                <button onClick={() => openEditModal(tx)} className="p-3 bg-white/5 hover:bg-white/10 rounded-xl text-brand-primary transition-colors" title="Edit">
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => openDeleteConfirm(tx)} className="p-3 bg-white/5 hover:bg-white/10 rounded-xl text-brand-rose transition-colors" title="Delete">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="flex justify-center pt-10">
                <button
                    onClick={() => setDisplayLimit(p => p + 100)}
                    className="glass px-10 py-4 rounded-full text-[10px] font-black uppercase tracking-[0.3em] text-text-secondary hover:text-white transition-all hover:bg-white/5 active:scale-95"
                >
                    Expand Search Horizon
                </button>
            </div>

            {/* Modal Glass */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-xl flex items-center justify-center p-6 z-[100] animate-in fade-in zoom-in-95 duration-300">
                    <div className="card-premium rounded-[48px] w-full max-w-xl shadow-[0_0_100px_-20px_rgba(59,130,246,0.2)] p-12 relative overflow-hidden">
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-brand-primary via-brand-secondary to-brand-emerald" />

                        <div className="flex justify-between items-center mb-10">
                            <div>
                                <h2 className="text-3xl font-black text-text-primary tracking-tighter">DATA TRANSMISSION</h2>
                                <p className="text-[10px] font-black text-brand-primary uppercase tracking-[0.2em] mt-1">{editingTx ? 'Update Existing Node' : 'Initialize New Operation'}</p>
                            </div>
                            <button onClick={() => setIsModalOpen(false)} className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl text-text-tertiary hover:text-white transition-all">
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-8">
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">Event Date *</label>
                                    <input
                                        type="date"
                                        required
                                        className="w-full bg-surface-highlight border border-border-base rounded-[24px] px-6 py-4 text-text-primary font-bold focus:bg-surface-hover transition-all outline-none"
                                        value={formData.date}
                                        onChange={e => setFormData({ ...formData, date: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">Magnitude (₹) *</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        className="w-full bg-surface-highlight border border-border-base rounded-[24px] px-6 py-4 text-text-primary font-black text-2xl tabular-nums focus:bg-surface-hover transition-all outline-none"
                                        value={formData.amount}
                                        onChange={e => setFormData({ ...formData, amount: parseFloat(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">Directional Vector *</label>
                                <div className="grid grid-cols-2 gap-4">
                                    {txTypes.map(t => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, txTypeId: t.id })}
                                            className={`py-4 rounded-[24px] border-2 text-[10px] font-black uppercase tracking-[0.2em] transition-all
                                                ${formData.txTypeId === t.id
                                                    ? (t.direction === 'IN' ? 'bg-brand-emerald border-brand-emerald text-white shadow-lg shadow-brand-emerald/20 scale-105' : 'bg-brand-rose border-brand-rose text-white shadow-lg shadow-brand-rose/20 scale-105')
                                                    : 'bg-white/5 border-white/5 text-text-secondary hover:border-white/10'}`}
                                        >
                                            {t.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">Category Classification *</label>
                                    <SearchableSelect
                                        options={categories}
                                        value={formData.categoryId ?? null}
                                        onChange={(val) => setFormData({ ...formData, categoryId: val })}
                                        placeholder="Select Channel..."
                                        allowCreate={true}
                                        onCreateNew={async () => {
                                            const name = prompt("Initialize new Category frequency:");
                                            if (name?.trim()) {
                                                try {
                                                    const res = await fetch(`${API_BASE_URL}/categories`, {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({ name: name.trim() })
                                                    });
                                                    if (!res.ok) throw new Error("Creation failed");
                                                    const newCat = await res.json();
                                                    setCategories(p => [...p, newCat]);
                                                    setFormData(p => ({ ...p, categoryId: newCat.id }));
                                                } catch (e) { alert("Failed to initialize category node."); }
                                            }
                                        }}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">Counterparty Party *</label>
                                    <SearchableSelect
                                        options={persons}
                                        value={formData.personId ?? null}
                                        onChange={(val) => setFormData({ ...formData, personId: val })}
                                        placeholder="Identify Actor..."
                                        allowCreate={true}
                                        onCreateNew={async () => {
                                            const name = prompt("Initialize new Actor identity:");
                                            if (name?.trim()) {
                                                try {
                                                    const res = await fetch(`${API_BASE_URL}/persons`, {
                                                        method: 'POST',
                                                        headers: { 'Content-Type': 'application/json' },
                                                        body: JSON.stringify({ name: name.trim() })
                                                    });
                                                    if (!res.ok) throw new Error("Creation failed");
                                                    const newPerson = await res.json();
                                                    setPersons(p => [...p, newPerson]);
                                                    setFormData(p => ({ ...p, personId: newPerson.id }));
                                                } catch (e) { alert("Failed to initialize actor identity."); }
                                            }
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest ml-1">Operational Annotations</label>
                                <textarea
                                    className="w-full bg-surface-highlight border border-border-base rounded-[24px] px-6 py-4 text-text-primary font-medium focus:bg-surface-hover transition-all outline-none h-24 resize-none"
                                    placeholder="Enter telemetry notes..."
                                    value={formData.note || ''}
                                    onChange={e => setFormData({ ...formData, note: e.target.value })}
                                />
                            </div>

                            <button
                                type="submit"
                                className="w-full py-6 bg-brand-primary hover:bg-brand-hover text-white rounded-[28px] font-black text-xs uppercase tracking-[0.3em] shadow-2xl shadow-brand-primary/40 transition-all transform active:scale-95 mt-4"
                            >
                                Execute Transmission
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal - Premium Design */}
            {deleteConfirmTx && (
                <div className="fixed inset-0 bg-black/95 backdrop-blur-xl flex items-center justify-center p-6 z-[100] animate-in fade-in zoom-in-95 duration-300">
                    <div className="card-premium rounded-[48px] w-full max-w-lg shadow-[0_0_150px_-30px_rgba(244,63,94,0.4)] p-10 relative overflow-hidden">
                        {/* Danger gradient stripe */}
                        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-rose-500 via-red-500 to-orange-500" />

                        {/* Warning icon */}
                        <div className="flex justify-center mb-6">
                            <div className="relative">
                                <div className="absolute inset-0 bg-rose-500/20 rounded-full blur-2xl animate-pulse" />
                                <div className="relative w-20 h-20 bg-gradient-to-br from-rose-500/20 to-red-500/20 rounded-full flex items-center justify-center border-2 border-rose-500/30">
                                    <ShieldAlert className="w-10 h-10 text-rose-400" />
                                </div>
                            </div>
                        </div>

                        <div className="text-center mb-8">
                            <h2 className="text-2xl font-black text-text-primary tracking-tight mb-2">CONFIRM DELETION</h2>
                            <p className="text-text-tertiary text-sm">This action cannot be undone after the undo window expires.</p>
                        </div>

                        {/* Transaction Preview Card */}
                        <div className="bg-surface-highlight border border-rose-500/20 rounded-3xl p-6 mb-8">
                            <div className="flex items-center gap-4">
                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center
                                    ${deleteConfirmTx.txType.direction === 'IN' ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-rose/10 text-brand-rose'}`}>
                                    {deleteConfirmTx.txType.direction === 'IN' ? <ArrowUpRight className="w-7 h-7" /> : <ArrowDownLeft className="w-7 h-7" />}
                                </div>
                                <div className="flex-1">
                                    <div className="font-bold text-text-primary text-lg">{deleteConfirmTx.person?.name}</div>
                                    <div className="text-xs text-text-tertiary uppercase tracking-wider">{deleteConfirmTx.category?.name} • {new Date(deleteConfirmTx.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                                </div>
                                <div className={`text-2xl font-black tabular-nums ${deleteConfirmTx.signedAmount >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                                    {deleteConfirmTx.signedAmount >= 0 ? '+' : '−'}₹{Math.abs(deleteConfirmTx.amount).toLocaleString('en-IN')}
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="grid grid-cols-2 gap-4">
                            <button
                                onClick={() => setDeleteConfirmTx(null)}
                                className="py-5 bg-white/5 hover:bg-white/10 text-text-secondary hover:text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="py-5 bg-gradient-to-r from-rose-500 to-red-500 hover:from-rose-600 hover:to-red-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-rose-500/30 transition-all transform active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isDeleting ? (
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                ) : (
                                    <>
                                        <Trash2 className="w-4 h-4" />
                                        Delete Forever
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Undo Toast Stack */}
            <div className="fixed bottom-8 right-8 z-[200] space-y-3">
                {undoToasts.map(toast => (
                    <div
                        key={toast.id}
                        className="bg-surface-card border border-amber-500/30 rounded-2xl p-5 shadow-2xl shadow-black/50 animate-in slide-in-from-right-10 duration-300 flex items-center gap-4 min-w-[340px]"
                    >
                        <div className="w-12 h-12 bg-amber-500/10 rounded-xl flex items-center justify-center">
                            <Trash2 className="w-6 h-6 text-amber-400" />
                        </div>
                        <div className="flex-1">
                            <div className="font-bold text-text-primary text-sm">{toast.transaction.person?.name}</div>
                            <div className="text-xs text-text-tertiary">Transaction deleted • ₹{toast.transaction.amount.toLocaleString('en-IN')}</div>
                        </div>
                        <div className="flex items-center gap-3">
                            {/* Countdown */}
                            <div className="relative w-10 h-10">
                                <svg className="w-10 h-10 -rotate-90">
                                    <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
                                    <circle
                                        cx="20" cy="20" r="16" fill="none" stroke="#f59e0b" strokeWidth="3"
                                        strokeDasharray={`${(toast.timeLeft / 8) * 100.5} 100.5`}
                                        strokeLinecap="round"
                                        className="transition-all duration-1000"
                                    />
                                </svg>
                                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-amber-400">{toast.timeLeft}</span>
                            </div>
                            <button
                                onClick={() => handleUndo(toast)}
                                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black rounded-xl font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5"
                            >
                                <Undo2 className="w-3.5 h-3.5" />
                                Undo
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
