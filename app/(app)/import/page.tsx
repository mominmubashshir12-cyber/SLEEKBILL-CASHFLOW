"use client";

import { useState, useEffect, useRef } from "react";
import { Upload, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2, Users, Package, FileText, ArrowUpRight } from "lucide-react";
import { importSleekBill, fetchImportLogs } from "@/app/lib/api";
import { useFirm } from "@/contexts/FirmContext";

const STAGES = [
    "Parsing file...",
    "Creating clients...",
    "Creating products...",
    "Importing invoices...",
    "Updating stock...",
    "Complete!"
];

export default function ImportPage() {
    const [file, setFile] = useState<File | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [importing, setImporting] = useState(false);
    const [currentStage, setCurrentStage] = useState(0);
    const [result, setResult] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const { currentFirm, isFirmsLoading } = useFirm();
    const [logs, setLogs] = useState<any[]>([]);

    useEffect(() => {
        if (currentFirm) {
            loadLogs();
        } else if (!isFirmsLoading) {
            setImporting(false);
        }
    }, [currentFirm, isFirmsLoading]);

    async function loadLogs() {
        try {
            const data = await fetchImportLogs(currentFirm?.id);
            setLogs(data);
        } catch (err) { console.error(err); }
    }

    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (importing && currentStage < 4) {
            interval = setInterval(() => {
                setCurrentStage(prev => {
                    if (prev < 4) return prev + 1;
                    return prev;
                });
            }, 800); // Progress every 800ms to stage 5.
        }
        return () => clearInterval(interval);
    }, [importing, currentStage]);

    async function handleImport() {
        if (!file) return;
        setImporting(true);
        setCurrentStage(0);
        setError(null);
        setResult(null);

        try {
            const data = await importSleekBill(file, currentFirm?.id);
            setCurrentStage(5); // Complete
            setResult(data.summary);
            loadLogs();
        } catch (err: any) {
            setError(err.message);
            setImporting(false);
            setCurrentStage(0);
        } finally {
            setTimeout(() => setImporting(false), 1000);
        }
    }

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            setFile(e.dataTransfer.files[0]);
        }
    };

    return (
        <div className="p-8 space-y-10 max-w-5xl mx-auto pb-20 scrollbar-hide">
            {/* Header */}
            <div>
                <h1 className="text-4xl font-black text-text-primary tracking-tighter uppercase">DATA BRIDGE</h1>
                <p className="text-text-secondary font-medium mt-1 uppercase text-[10px] tracking-[0.2em]">SLEEKBILL INTEGRATION • IMPORT</p>
            </div>

            {/* Main Content */}
            {!importing && !result && (
                <div
                    className={`border-2 border-dashed rounded-3xl p-12 text-center transition-all duration-300 relative overflow-hidden group 
                        ${isDragging ? 'border-brand-primary bg-brand-primary/5' : 'border-border-base bg-surface-highlight hover:border-brand-primary hover:bg-surface'}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <div className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-10 transition-opacity bg-[radial-gradient(circle_at_center,var(--color-brand-primary)_0,transparent_50%)]" />

                    <div className="relative z-10 flex flex-col items-center">
                        <div className="p-4 bg-surface rounded-2xl mb-6 shadow-xl border border-border-base group-hover:scale-110 group-hover:-translate-y-2 transition-all duration-300">
                            <Upload className="w-10 h-10 text-brand-primary" />
                        </div>
                        <h3 className="text-xl font-bold text-text-primary mb-2">Drag & Drop your SleekBill export</h3>
                        <p className="text-sm text-text-tertiary font-medium mb-6">or click to browse from your computer</p>

                        <div className="flex gap-2 mb-6">
                            <span className="px-3 py-1 bg-surface border border-border-base rounded-lg text-[10px] font-black tracking-widest text-text-secondary uppercase">.XLS</span>
                            <span className="px-3 py-1 bg-surface border border-border-base rounded-lg text-[10px] font-black tracking-widest text-text-secondary uppercase">.XLSX</span>
                            <span className="px-3 py-1 bg-surface border border-border-base rounded-lg text-[10px] font-black tracking-widest text-text-secondary uppercase">.CSV</span>
                        </div>

                        <input
                            type="file"
                            accept=".xls,.xlsx,.csv"
                            onChange={e => setFile(e.target.files?.[0] || null)}
                            className="hidden"
                            id="file-upload"
                        />
                        <label
                            htmlFor="file-upload"
                            className="px-6 py-3 bg-brand-primary text-white font-bold rounded-xl cursor-pointer hover:bg-brand-primary/90 transition-colors uppercase tracking-widest text-xs"
                        >
                            Select File
                        </label>

                        {file && (
                            <div className="mt-8 flex items-center gap-3 bg-brand-primary/10 border border-brand-primary/20 p-4 rounded-xl animate-in fade-in slide-in-from-bottom-2">
                                <FileSpreadsheet className="w-6 h-6 text-brand-primary" />
                                <div className="text-left">
                                    <div className="text-sm font-bold text-text-primary">{file.name}</div>
                                    <div className="text-[10px] text-brand-primary font-black uppercase tracking-widest">Selected for import</div>
                                </div>
                                <button onClick={handleImport} className="ml-4 px-4 py-2 bg-brand-primary text-white text-xs font-bold uppercase tracking-widest rounded-lg hover:shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all">
                                    Start Import
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Progress Stages */}
            {importing && (
                <div className="card-premium p-8 rounded-3xl border border-border-base bg-surface-highlight animate-in fade-in zoom-in-95 duration-300">
                    <h3 className="text-lg font-bold text-text-primary uppercase tracking-widest mb-8 flex items-center gap-3">
                        {currentStage < 5 ? <Loader2 className="w-5 h-5 text-brand-primary animate-spin" /> : <CheckCircle2 className="w-5 h-5 text-[#10B981]" />}
                        {currentStage < 5 ? 'Processing Data...' : 'Import Complete'}
                    </h3>

                    <div className="relative pl-6 space-y-8">
                        {/* Timeline line */}
                        <div className="absolute top-2 bottom-2 left-[13px] w-0.5 bg-border-base" />

                        {STAGES.map((stage, idx) => {
                            const isPast = currentStage > idx;
                            const isCurrent = currentStage === idx;
                            const isFuture = currentStage < idx;

                            return (
                                <div key={idx} className={`relative flex items-center gap-4 transition-all duration-500 ${isFuture ? 'opacity-30' : 'opacity-100'}`}>
                                    <div className={`absolute -left-[19px] w-4 h-4 rounded-full border-2 bg-surface z-10 transition-colors duration-300
                                        ${isPast ? 'border-[#10B981] bg-[#10B981]' : isCurrent ? 'border-brand-primary bg-brand-primary animate-pulse' : 'border-border-base'}`}
                                    />
                                    <div className={`font-bold tracking-wide text-sm uppercase ${isCurrent ? 'text-brand-primary' : isPast ? 'text-[#10B981]' : 'text-text-tertiary'}`}>
                                        {stage}
                                    </div>
                                    {isPast && <CheckCircle2 className="w-4 h-4 text-[#10B981] animate-in zoom-in" />}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Results Dashboard */}
            {result && !importing && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8">
                    <div className="bg-[#10B981]/10 border border-[#10B981]/20 rounded-xl p-6">
                        <h3 className="text-lg font-semibold text-[#10B981] flex items-center gap-2 mb-3">
                            <CheckCircle2 className="w-5 h-5" /> Import Successful — {result.format === 'ITEMS' ? 'Items/Products' : result.format === 'VENDORS' ? 'Vendors' : result.format === 'CLIENTS' ? 'Clients/Customers' : 'Sales & Invoices'}
                        </h3>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            {result.format === 'ITEMS' ? (
                                <>
                                    <div><span className="text-text-secondary">Total Items in File:</span> <span className="font-bold text-text-primary">{result.totalRecords}</span></div>
                                    <div><span className="text-text-secondary">New Products Created:</span> <span className="font-bold text-[#10B981]">{result.created}</span></div>
                                    <div><span className="text-text-secondary">Products Updated:</span> <span className="font-bold text-brand-primary">{result.updated || 0}</span></div>
                                    <div><span className="text-text-secondary">Skipped/Errors:</span> <span className="font-bold text-amber-500">{result.skipped}</span></div>
                                </>
                            ) : result.format === 'VENDORS' ? (
                                <>
                                    <div><span className="text-text-secondary">Total Vendors in File:</span> <span className="font-bold text-text-primary">{result.totalRecords}</span></div>
                                    <div><span className="text-text-secondary">New Vendors Created:</span> <span className="font-bold text-[#10B981]">{result.created}</span></div>
                                    <div><span className="text-text-secondary">Existing Updated:</span> <span className="font-bold text-brand-primary">{result.updated || 0}</span></div>
                                    <div><span className="text-text-secondary">Skipped/Errors:</span> <span className="font-bold text-amber-500">{result.skipped}</span></div>
                                </>
                            ) : result.format === 'CLIENTS' ? (
                                <>
                                    <div><span className="text-text-secondary">Total Clients in File:</span> <span className="font-bold text-text-primary">{result.totalRecords}</span></div>
                                    <div><span className="text-text-secondary">New Clients Created:</span> <span className="font-bold text-[#10B981]">{result.created}</span></div>
                                    <div><span className="text-text-secondary">Existing Updated:</span> <span className="font-bold text-brand-primary">{result.updated || 0}</span></div>
                                    <div><span className="text-text-secondary">Skipped/Errors:</span> <span className="font-bold text-amber-500">{result.skipped}</span></div>
                                </>
                            ) : (
                                <>
                                    <div><span className="text-text-secondary">Accounts Found:</span> <span className="font-bold text-text-primary">{result.totalAccounts}</span></div>
                                    <div><span className="text-text-secondary">New Clients Created:</span> <span className="font-bold text-text-primary">{result.clientCount}</span></div>
                                    <div><span className="text-text-secondary">New Products Created:</span> <span className="font-bold text-text-primary">{result.productCount}</span></div>
                                    <div><span className="text-text-secondary">Invoices Imported:</span> <span className="font-bold text-text-primary">{result.invoiceCount}</span></div>
                                    <div><span className="text-text-secondary">Skipped (duplicates):</span> <span className="font-bold text-amber-500">{result.skipped}</span></div>
                                    <div><span className="text-text-secondary">Errors:</span> <span className="font-bold text-rose-500">{result.errors?.length || 0}</span></div>
                                </>
                            )}
                        </div>
                        {result.errors?.length > 0 && (
                            <details className="mt-3">
                                <summary className="text-xs text-rose-500 cursor-pointer">Show errors ({result.errors.length})</summary>
                                <div className="mt-2 text-xs text-rose-500 max-h-32 overflow-y-auto">
                                    {result.errors.map((e: string, i: number) => <div key={i}>• {e}</div>)}
                                </div>
                            </details>
                        )}
                    </div>

                    <button
                        onClick={() => { setResult(null); setFile(null); }}
                        className="px-6 py-3 bg-surface border border-border-base text-text-primary font-bold rounded-xl hover:bg-surface-highlight transition-colors uppercase tracking-widest text-xs mt-6 inline-block"
                    >
                        Import Another File
                    </button>

                    {result.errorDetails?.length > 0 && (
                        <div className="mt-4 p-6 border border-red-500/20 bg-red-500/5 rounded-2xl text-sm text-red-400 font-mono">
                            <p className="font-bold mb-3 text-red-500 uppercase tracking-widest text-[10px]">Error Details Log:</p>
                            <div className="max-h-32 overflow-y-auto space-y-1 custom-scrollbar">
                                {result.errorDetails.map((e: string, i: number) => <div key={i} className="flex gap-2"><span className="text-red-500/50">[{i + 1}]</span> {e}</div>)}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {error && (
                <div className="p-6 border border-red-500/30 bg-red-500/10 rounded-2xl flex items-start gap-4">
                    <div className="p-2 bg-red-500/20 rounded-xl shrink-0">
                        <AlertCircle className="w-6 h-6 text-red-500" />
                    </div>
                    <div>
                        <h4 className="text-red-500 font-bold uppercase tracking-widest text-xs mb-1">Import Failed</h4>
                        <p className="text-text-primary text-sm font-medium">{error}</p>
                    </div>
                </div>
            )}

            {/* Import History */}
            {logs.length > 0 && !importing && (
                <div className="mt-12">
                    <h2 className="text-xl font-bold text-text-primary uppercase tracking-widest mb-6">Import History</h2>
                    <div className="card-premium rounded-3xl overflow-hidden border border-border-base bg-surface-highlight">
                        <table className="w-full text-left">
                            <thead className="text-text-tertiary text-[10px] font-black uppercase tracking-[0.2em] bg-surface border-b border-border-base">
                                <tr>
                                    <th className="px-8 py-5">Date</th>
                                    <th className="px-8 py-5">File Name</th>
                                    <th className="px-8 py-5 text-right">Records</th>
                                    <th className="px-8 py-5">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-base">
                                {logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-surface-hover transition-colors duration-150 group">
                                        <td className="px-8 py-5">
                                            <div className="text-text-primary font-bold text-sm">
                                                {new Date(log.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </div>
                                            <div className="text-text-tertiary text-[10px] font-black uppercase tracking-widest mt-0.5">
                                                {new Date(log.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </td>
                                        <td className="px-8 py-5">
                                            <div className="text-brand-primary font-medium text-sm flex items-center gap-2">
                                                <FileSpreadsheet className="w-4 h-4" />
                                                {log.fileName}
                                            </div>
                                        </td>
                                        <td className="px-8 py-5 text-right">
                                            <div className="text-text-primary font-black tabular-nums">{log.imported}</div>
                                        </td>
                                        <td className="px-8 py-5">
                                            {log.errors > 0 ? (
                                                <div className="inline-flex items-center px-3 py-1 rounded-sm text-[8px] font-black tracking-widest uppercase border bg-orange-500/10 text-orange-500 border-orange-500/20">
                                                    {log.errors} Errors
                                                </div>
                                            ) : (
                                                <div className="inline-flex items-center px-3 py-1 rounded-sm text-[8px] font-black tracking-widest uppercase border bg-[#10B981]/10 text-[#10B981] border-[#10B981]/20">
                                                    Success
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
