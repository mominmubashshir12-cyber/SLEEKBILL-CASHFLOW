"use client";

import { useState, useRef, useCallback } from 'react';
import { scanReceipt, type ScanResult } from '@/app/lib/scanReceipt';
import { fetchCategories, fetchPersons, fetchTxTypes, type Category, type Person, type TxType, parseTextWithAI, type AITransaction } from '@/app/lib/api';
import { useEffect } from 'react';
import {
    Camera, Upload, FileText, Zap, CheckCircle, AlertCircle,
    Loader2, X, ArrowRight, Receipt, Sparkles, Eye, BookOpen, Edit2, Trash2, Save
} from 'lucide-react';

type ScanMode = 'SINGLE' | 'DIARY';

export default function OCRScanPage() {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [scanning, setScanning] = useState(false);
    const [progress, setProgress] = useState(0);
    const [result, setResult] = useState<ScanResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [scanMode, setScanMode] = useState<ScanMode>('SINGLE');

    // Single Form state
    const [amount, setAmount] = useState('');
    const [date, setDate] = useState('');
    const [note, setNote] = useState('');
    const [txTypeId, setTxTypeId] = useState('');
    const [categoryId, setCategoryId] = useState('');
    const [personId, setPersonId] = useState('');

    // Bulk Mode state
    const [drafts, setDrafts] = useState<(AITransaction & { id: number, status: 'draft' | 'saving' | 'saved' | 'error' })[]>([]);
    const [aiProcessing, setAiProcessing] = useState(false);

    // Reference data
    const [txTypes, setTxTypes] = useState<TxType[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [persons, setPersons] = useState<Person[]>([]);
    const [creating, setCreating] = useState(false);
    const [created, setCreated] = useState(false);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        Promise.all([fetchTxTypes(), fetchCategories(), fetchPersons()]).then(([tx, cat, per]) => {
            setTxTypes(tx);
            setCategories(cat.sort((a, b) => a.name.localeCompare(b.name)));
            setPersons(per.sort((a, b) => a.name.localeCompare(b.name)));
            // Default to first expense type
            const expenseType = tx.find(t => t.direction === 'OUT');
            if (expenseType) setTxTypeId(expenseType.id.toString());
        });
    }, []);

    const handleFileSelect = useCallback((selectedFile: File) => {
        if (!selectedFile.type.startsWith('image/')) {
            setError('Please select an image file');
            return;
        }
        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
        setResult(null);
        setError(null);
        setCreated(false);
        setDrafts([]);
    }, []);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        const droppedFile = e.dataTransfer.files[0];
        if (droppedFile) handleFileSelect(droppedFile);
    }, [handleFileSelect]);

    const handleScan = async () => {
        if (!file) return;

        setScanning(true);
        setProgress(0);
        setError(null);

        try {
            // 1. Scan with Tesseract (Local) - always good to have raw text as backup
            const scanResult = await scanReceipt(file, setProgress);
            setResult(scanResult);

            // 2. Prepare for AI (Vision)
            const base64 = await new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(file);
            });

            if (scanMode === 'SINGLE') {
                // Try AI first for better accuracy (Vision)
                setAiProcessing(true);
                try {
                    const aiTxns = await parseTextWithAI(scanResult.rawText, base64);
                    if (aiTxns.length > 0) {
                        const best = aiTxns[0];
                        setAmount(best.amount?.toString() || scanResult.amount?.toString() || '');
                        setDate(best.date || scanResult.date || '');
                        setNote(best.description || scanResult.description || '');

                        // Auto-select type if AI guessed it
                        if (best.type === 'INCOME') {
                            const inType = txTypes.find(t => t.direction === 'IN');
                            if (inType) setTxTypeId(inType.id.toString());
                        } else {
                            const outType = txTypes.find(t => t.direction === 'OUT');
                            if (outType) setTxTypeId(outType.id.toString());
                        }

                        // Auto-select category if AI guessed it
                        if (best.categoryGuess) {
                            const match = categories.find(c => c.name.toLowerCase().includes(best.categoryGuess!.toLowerCase()));
                            if (match) setCategoryId(match.id.toString());
                        }
                    } else {
                        throw new Error("No AI results");
                    }
                } catch (e) {
                    console.warn("AI Single Scan failed/skipped, falling back to local OCR", e);
                    // Fallback to Tesseract results (already in scanResult)
                    if (scanResult.amount) setAmount(scanResult.amount.toString());
                    if (scanResult.date) setDate(scanResult.date);
                    if (scanResult.description) setNote(scanResult.description);
                } finally {
                    setAiProcessing(false);
                }
            } else {
                // DIARY MODE: Send text AND image to AI
                setAiProcessing(true);
                try {
                    const aiTxns = await parseTextWithAI(scanResult.rawText, base64);
                    setDrafts(aiTxns.map((t, i) => ({ ...t, id: i, status: 'draft' })));
                } catch (e: any) {
                    if (e.message.includes('not configured')) {
                        setError('Gemini API key is missing. Add GEMINI_API_KEY to server .env to use Diary Mode.');
                    } else {
                        setError('Failed to interpret diary entries. Handwriting might be unclear.');
                    }
                } finally {
                    setAiProcessing(false);
                }
            }
        } catch (err) {
            setError('Failed to scan image. Please try again.');
            console.error('Scan error:', err);
        } finally {
            setScanning(false);
        }
    };

    const handleCreateTransaction = async (force = false) => {
        if (!amount || !txTypeId) {
            setError('Please enter amount and select transaction type');
            return;
        }

        setCreating(true);
        try {
            const payload: any = {
                amount: parseFloat(amount),
                date: date || new Date().toISOString().split('T')[0],
                note: note || 'Scanned receipt',
                txTypeId: parseInt(txTypeId),
                categoryId: categoryId ? parseInt(categoryId) : undefined,
                personId: personId ? parseInt(personId) : undefined,
            };
            if (force) payload.force = true;

            const res = await createTx(payload);

            if (res && res.error === 'DUPLICATE_TRANSACTION') {
                const tx = res.existingTransaction;
                const txDate = new Date(tx.date).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric'
                });

                const details = [
                    `📅 Date: ${txDate}`,
                    `💰 Amount: Rs. ${tx.amount?.toLocaleString('en-IN')}`,
                    `📊 Type: ${tx.type || 'N/A'} (${tx.direction || ''})`,
                    tx.category ? `🏷️ Category: ${tx.category}` : null,
                    tx.person ? `👤 Party: ${tx.person}` : null,
                    tx.note ? `📝 Note: ${tx.note}` : null,
                    ``,
                    `👤 Created by: ${tx.createdBy}`,
                    tx.createdAt ? `🕐 Created at: ${new Date(tx.createdAt).toLocaleString('en-IN')}` : null
                ].filter(Boolean).join('\n');

                const confirmed = window.confirm(
                    `⚠️ Duplicate Transaction Detected!\n\nAn identical transaction already exists:\n\n${details}\n\nDo you still want to create this transaction?`
                );

                if (confirmed) {
                    await handleCreateTransaction(true);
                }
                return;
            }

            setCreated(true);
            setTimeout(() => {
                resetScan();
                setCreated(false);
            }, 3000);
        } catch (err) {
            setError('Failed to create transaction');
        } finally {
            setCreating(false);
        }
    };

    const createTx = async (data: any) => {
        const response = await fetch('http://localhost:3456/api/transactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (!response.ok) throw new Error('Failed to create transaction');
        return response.json();
    };

    const handleBulkCreate = async () => {
        const toSave = drafts.filter(d => d.status === 'draft');
        if (toSave.length === 0) return;

        for (const draft of toSave) {
            // Update status to saving
            setDrafts(prev => prev.map(d => d.id === draft.id ? { ...d, status: 'saving' } : d));

            try {
                // Find matching category/type
                const type = txTypes.find(t => draft.type === 'INCOME' ? t.direction === 'IN' : t.direction === 'OUT') || txTypes[0];
                const cat = categories.find(c => c.name.toLowerCase() === draft.categoryGuess?.toLowerCase());

                await createTx({
                    amount: draft.amount,
                    date: draft.date,
                    note: draft.description,
                    txTypeId: type.id,
                    categoryId: cat?.id
                });

                // Update status to saved
                setDrafts(prev => prev.map(d => d.id === draft.id ? { ...d, status: 'saved' } : d));
            } catch (e) {
                setDrafts(prev => prev.map(d => d.id === draft.id ? { ...d, status: 'error' } : d));
            }
        }

        // Hide saved items after delay
        setTimeout(() => {
            setDrafts(prev => prev.filter(d => d.status !== 'saved'));
        }, 2000);
    };

    const deleteDraft = (id: number) => {
        setDrafts(prev => prev.filter(d => d.id !== id));
    };

    const resetScan = () => {
        setFile(null);
        setPreview(null);
        setResult(null);
        setAmount('');
        setDate('');
        setNote('');
        setError(null);
        setCreated(false);
        setDrafts([]);
    };

    return (
        <div className="p-6 md:p-8 space-y-8 max-w-6xl mx-auto pb-24 scrollbar-hide">
            {/* Header */}
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-gradient-to-br from-brand-secondary/20 to-brand-primary/20 rounded-2xl">
                        <Receipt className="w-6 h-6 text-brand-secondary" />
                    </div>
                    <div>
                        <h1 className="text-3xl md:text-4xl font-black text-text-primary tracking-tighter">AI SCANNER</h1>
                        <p className="text-text-secondary font-medium mt-1 uppercase text-[10px] tracking-[0.2em]">Digitize Receipts & Diaries</p>
                    </div>
                </div>

                {/* Mode Toggle */}
                <div className="flex bg-surface-highlight p-1 rounded-2xl">
                    <button
                        onClick={() => setScanMode('SINGLE')}
                        className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${scanMode === 'SINGLE' ? 'bg-brand-primary text-white shadow-lg shadow-brand-primary/30' : 'text-text-tertiary hover:text-text-secondary'}`}
                    >
                        Single Receipt
                    </button>
                    <button
                        onClick={() => setScanMode('DIARY')}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${scanMode === 'DIARY' ? 'bg-brand-secondary text-white shadow-lg shadow-brand-secondary/30' : 'text-text-tertiary hover:text-text-secondary'}`}
                    >
                        <BookOpen className="w-3 h-3" />
                        Smart Diary
                    </button>
                </div>
            </header>

            <div className={`grid grid-cols-1 ${result ? 'lg:grid-cols-2' : ''} gap-8`}>
                {/* Upload Zone */}
                <div className="space-y-6">
                    {!file ? (
                        <div
                            onDrop={handleDrop}
                            onDragOver={(e) => e.preventDefault()}
                            onClick={() => fileInputRef.current?.click()}
                            className="card-premium p-12 rounded-[40px] border-2 border-dashed border-border-base hover:border-brand-primary/50 transition-all cursor-pointer group"
                        >
                            <div className="flex flex-col items-center justify-center text-center space-y-6">
                                <div className="p-6 bg-brand-primary/10 rounded-3xl group-hover:scale-110 transition-transform">
                                    <Upload className="w-12 h-12 text-brand-primary" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-black text-text-primary tracking-tight">
                                        {scanMode === 'SINGLE' ? 'Drop Receipt Here' : 'Drop Diary Page Here'}
                                    </h3>
                                    <p className="text-text-tertiary text-sm font-medium mt-2">or click to browse files</p>
                                </div>
                            </div>
                            <input ref={fileInputRef} type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} className="hidden" />
                        </div>
                    ) : (
                        <div className="card-premium p-6 rounded-[32px] relative sticky top-8">
                            <button
                                onClick={resetScan}
                                className="absolute top-4 right-4 p-2 bg-surface-highlight hover:bg-brand-rose/20 rounded-xl transition-colors z-10"
                            >
                                <X className="w-5 h-5 text-text-tertiary hover:text-brand-rose" />
                            </button>

                            <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-surface-highlight">
                                {preview && (
                                    <img src={preview} alt="Receipt preview" className="w-full h-full object-contain" />
                                )}
                            </div>

                            {!result && !scanning && (
                                <button
                                    onClick={handleScan}
                                    className={`w-full mt-6 py-4 text-white font-black text-sm uppercase tracking-widest rounded-2xl flex items-center justify-center gap-3 transition-all hover:shadow-xl hover:shadow-brand-primary/30 ${scanMode === 'DIARY' ? 'bg-brand-secondary hover:bg-brand-secondary/90' : 'bg-brand-primary hover:bg-brand-primary/90'}`}
                                >
                                    <Sparkles className="w-5 h-5" />
                                    Scan {scanMode === 'DIARY' ? 'Diary Page' : 'Receipt'}
                                </button>
                            )}

                            {(scanning || aiProcessing) && (
                                <div className="mt-6 space-y-3">
                                    <div className="flex items-center gap-3">
                                        <Loader2 className="w-5 h-5 text-brand-primary animate-spin" />
                                        <span className="text-sm font-bold text-text-primary">
                                            {aiProcessing ? 'AI interpreting handwriting...' : 'Scanning text...'}
                                        </span>
                                        {!aiProcessing && <span className="ml-auto text-sm font-black text-brand-primary">{progress}%</span>}
                                    </div>
                                    {!aiProcessing && (
                                        <div className="h-2 bg-surface-highlight rounded-full overflow-hidden">
                                            <div className="h-full bg-brand-primary rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Workflow Area */}
                <div className="space-y-6">
                    {/* Error Message */}
                    {error && (
                        <div className="p-4 bg-brand-rose/10 border border-brand-rose/20 rounded-2xl flex items-center gap-3">
                            <AlertCircle className="w-5 h-5 text-brand-rose" />
                            <span className="text-sm font-bold text-brand-rose">{error}</span>
                        </div>
                    )}

                    {/* SINGLE MODE FORM */}
                    {scanMode === 'SINGLE' && result && !created && (
                        <div className="card-premium p-8 rounded-[32px] animate-in fade-in slide-in-from-right-4 duration-500">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="p-2 bg-brand-emerald/10 rounded-xl">
                                    <Zap className="w-5 h-5 text-brand-emerald" />
                                </div>
                                <h3 className="text-lg font-black text-text-primary tracking-tight">Create Transaction</h3>
                            </div>

                            <div className="space-y-5">
                                {/* Amount */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Amount *</label>
                                    <div className="relative">
                                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary font-bold">Rs. </span>
                                        <input
                                            type="number"
                                            value={amount}
                                            onChange={(e) => setAmount(e.target.value)}
                                            className="w-full bg-surface-highlight border border-border-base rounded-2xl pl-10 pr-5 py-3.5 text-text-primary font-black text-xl focus:border-brand-primary/50 outline-none transition-all"
                                            placeholder="0.00"
                                        />
                                    </div>
                                </div>

                                {/* Date */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Date</label>
                                    <input
                                        type="date"
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                        className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:border-brand-primary/50 outline-none transition-all"
                                    />
                                </div>

                                {/* Transaction Type */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Type *</label>
                                    <select
                                        value={txTypeId}
                                        onChange={(e) => setTxTypeId(e.target.value)}
                                        className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:border-brand-primary/50 outline-none transition-all appearance-none cursor-pointer"
                                    >
                                        <option value="" className="bg-surface text-text-primary">Select type...</option>
                                        {txTypes.map(t => (
                                            <option key={t.id} value={t.id} className="bg-surface text-text-primary">{t.name}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Category */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Category</label>
                                    <select
                                        value={categoryId}
                                        onChange={(e) => setCategoryId(e.target.value)}
                                        className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:border-brand-primary/50 outline-none transition-all appearance-none cursor-pointer"
                                    >
                                        <option value="" className="bg-surface text-text-primary">Select category...</option>
                                        {categories.map(c => (
                                            <option key={c.id} value={c.id} className="bg-surface text-text-primary">{c.name}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Party */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Party</label>
                                    <select
                                        value={personId}
                                        onChange={(e) => setPersonId(e.target.value)}
                                        className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:border-brand-primary/50 outline-none transition-all appearance-none cursor-pointer"
                                    >
                                        <option value="" className="bg-surface text-text-primary">Select party...</option>
                                        {persons.map(p => (
                                            <option key={p.id} value={p.id} className="bg-surface text-text-primary">{p.name}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Note */}
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Description</label>
                                    <input
                                        type="text"
                                        value={note}
                                        onChange={(e) => setNote(e.target.value)}
                                        className="w-full bg-surface-highlight border border-border-base rounded-2xl px-5 py-3.5 text-text-primary font-bold focus:border-brand-primary/50 outline-none transition-all"
                                        placeholder="Transaction description"
                                    />
                                </div>

                                {/* Submit */}
                                <button
                                    onClick={() => handleCreateTransaction()}
                                    disabled={creating || !amount || !txTypeId}
                                    className="w-full py-4 bg-brand-emerald hover:bg-brand-emerald/90 disabled:opacity-50 text-white font-black text-sm uppercase tracking-widest rounded-2xl flex items-center justify-center gap-3 transition-all"
                                >
                                    {creating ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <>
                                            <CheckCircle className="w-5 h-5" />
                                            Create Transaction
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* DIARY MODE LIST */}
                    {scanMode === 'DIARY' && drafts.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-black text-text-primary">Detected Entries ({drafts.length})</h3>
                                <button
                                    onClick={handleBulkCreate}
                                    className="px-4 py-2 bg-brand-emerald text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-brand-emerald/90 transition-all flex items-center gap-2"
                                >
                                    <Save className="w-4 h-4" /> Save All
                                </button>
                            </div>

                            <div className="space-y-3">
                                {drafts.map((draft, idx) => (
                                    <div key={draft.id} className="p-4 bg-surface rounded-2xl border border-border-base flex gap-4 items-start group">
                                        <div className="flex-1 space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${draft.type === 'INCOME' ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-rose/10 text-brand-rose'}`}>
                                                    {draft.type}
                                                </span>
                                                <span className="text-xs text-text-tertiary">{draft.date}</span>
                                            </div>
                                            <div className="flex items-baseline gap-1">
                                                <span className="text-text-tertiary text-xs">Rs. </span>
                                                <span className="text-lg font-black text-text-primary">{draft.amount.toLocaleString()}</span>
                                            </div>
                                            <p className="text-sm text-text-secondary font-medium">{draft.description}</p>
                                            {draft.categoryGuess && (
                                                <div className="text-xs text-text-tertiary flex items-center gap-1">
                                                    <Sparkles className="w-3 h-3 text-brand-secondary" />
                                                    Guessed: {draft.categoryGuess}
                                                </div>
                                            )}
                                        </div>

                                        {/* Status / Delete */}
                                        <div className="flex flex-col items-end gap-2">
                                            {draft.status === 'draft' && (
                                                <button onClick={() => deleteDraft(draft.id)} className="p-2 text-text-tertiary hover:text-brand-rose hover:bg-brand-rose/10 rounded-xl transition-all">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            )}
                                            {draft.status === 'saving' && <Loader2 className="w-4 h-4 animate-spin text-brand-primary" />}
                                            {draft.status === 'saved' && <CheckCircle className="w-5 h-5 text-brand-emerald" />}
                                            {draft.status === 'error' && <AlertCircle className="w-5 h-5 text-brand-rose" />}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Success Message */}
                    {created && (
                        <div className="card-premium p-12 rounded-[32px] text-center animate-in fade-in zoom-in duration-500">
                            <div className="p-6 bg-brand-emerald/10 rounded-3xl w-fit mx-auto mb-6">
                                <CheckCircle className="w-16 h-16 text-brand-emerald" />
                            </div>
                            <h3 className="text-2xl font-black text-text-primary tracking-tight">Success!</h3>
                            <p className="text-text-tertiary mt-2 font-medium">Transaction(s) created successfully.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
