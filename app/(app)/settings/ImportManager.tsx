import { toast } from "sonner";
import { useState } from 'react';
import Papa from 'papaparse';

interface CSVMapping {
    date: string;
    amount: string;
    description: string;
    party: string;
    category?: string;
}

export default function ImportManager() {
    const [file, setFile] = useState<File | null>(null);
    const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
    const [parsedData, setParsedData] = useState<any[]>([]);
    const [mapping, setMapping] = useState<CSVMapping>({
        date: '', amount: '', description: '', party: '', category: ''
    });
    const [step, setStep] = useState<'UPLOAD' | 'MAP' | 'REVIEW'>('UPLOAD');
    const [importing, setImporting] = useState(false);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setFile(f);

        Papa.parse(f, {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                if (results.meta.fields) {
                    setCsvHeaders(results.meta.fields);
                    setParsedData(results.data);
                    setStep('MAP');
                }
            }
        });
    };

    const handleImport = async () => {
        if (!file || parsedData.length === 0) return;
        setImporting(true);

        const transactions = parsedData.map(row => ({
            date: mapping.date ? row[mapping.date] : '',
            amount: mapping.amount ? parseFloat(row[mapping.amount] || '0') : 0,
            note: mapping.description ? row[mapping.description] : '',
            partyName: mapping.party ? row[mapping.party] : '',
            categoryName: mapping.category ? row[mapping.category] : ''
        })).filter((t: any) => t.date && !isNaN(t.amount));

        try {
            const res = await fetch('http://localhost:3456/api/transactions/bulk', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transactions })
            });
            if (!res.ok) throw new Error('Import failed');
            toast( 'Import Successful!' );
            setStep('UPLOAD');
            setFile(null);
        } catch (e) {
            toast( 'Error during import' );
        } finally {
            setImporting(false);
        }
    };

    return (
        <div className="bg-surface p-6 rounded-xl border border-border-base shadow-sm space-y-6">
            <h2 className="text-xl font-bold text-text-primary">Bulk Import</h2>

            {step === 'UPLOAD' && (
                <div className="border-2 border-dashed border-border-base rounded-xl p-8 text-center hover:bg-surface-highlight transition-colors">
                    <input type="file" accept=".csv" onChange={handleFileUpload} className="hidden" id="csv-upload" />
                    <label htmlFor="csv-upload" className="cursor-pointer">
                        <div className="text-brand-primary font-bold text-lg">Click to Upload CSV</div>
                        <p className="text-text-tertiary text-sm mt-1">Accepts standard banking exports</p>
                    </label>
                </div>
            )}

            {step === 'MAP' && (
                <div className="space-y-4">
                    <h3 className="text-sm font-bold text-text-secondary uppercase">Map Columns</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {(Object.keys(mapping) as Array<keyof CSVMapping>).map(field => (
                            <div key={field}>
                                <label className="block text-xs font-semibold uppercase text-text-secondary mb-1">{field}</label>
                                <select
                                    className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary"
                                    value={mapping[field]}
                                    onChange={e => setMapping({ ...mapping, [field]: e.target.value })}
                                >
                                    <option value="">Select Column...</option>
                                    {csvHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                                </select>
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-end gap-3">
                        <button onClick={() => setStep('UPLOAD')} className="text-text-secondary font-semibold">Cancel</button>
                        <button
                            onClick={() => setStep('REVIEW')}
                            disabled={!mapping.date || !mapping.amount} // Minimal requirement
                            className="bg-brand-primary text-white font-bold px-4 py-2 rounded-lg disabled:opacity-50"
                        >
                            Next: Review
                        </button>
                    </div>
                </div>
            )}

            {step === 'REVIEW' && (
                <div className="space-y-4">
                    <div className="overflow-x-auto border border-border-base rounded-lg">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-surface-highlight text-text-tertiary font-semibold">
                                <tr>
                                    <th className="p-3">Date</th>
                                    <th className="p-3">Party</th>
                                    <th className="p-3">Description</th>
                                    <th className="p-3 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {parsedData.slice(0, 5).map((row, i) => (
                                    <tr key={i} className="border-t border-border-subtle">
                                        <td className="p-3">{row[mapping.date]}</td>
                                        <td className="p-3">{row[mapping.party]}</td>
                                        <td className="p-3">{row[mapping.description]}</td>
                                        <td className="p-3 text-right">{row[mapping.amount]}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <p className="p-2 text-xs text-text-tertiary text-center">Showing first 5 of {parsedData.length} records</p>
                    </div>

                    <div className="flex justify-end gap-3">
                        <button onClick={() => setStep('MAP')} className="text-text-secondary font-semibold">Back</button>
                        <button
                            onClick={handleImport}
                            disabled={importing}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg shadow-sm"
                        >
                            {importing ? 'Importing...' : `Import ${parsedData.length} Transactions`}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
