"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/hooks/useSafeRouter";;
import { fetchPurchaseBill, recordPurchaseBillPayment } from "../../../lib/api";
import { ArrowLeft, ShoppingCart, CheckCircle2, IndianRupee, Download } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";

export default function PurchaseBillDetailView({ id: idProp }: { id: string }) {
    const router = useRouter();
    const id = Number(idProp);

    const [bill, setBill] = useState<any | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Payment modal state
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [payAmount, setPayAmount] = useState(0);
    const [payMode, setPayMode] = useState("CASH");
    const [payRef, setPayRef] = useState("");
    const [payNote, setPayNote] = useState("");
    const [recording, setRecording] = useState(false);

    useEffect(() => { loadBill(); }, [id]);

    const loadBill = async () => {
        try {
            setLoading(true);
            const data = await fetchPurchaseBill(id);
            setBill(data);
            setPayAmount(data.balanceDue);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleRecordPayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (payAmount <= 0 || payAmount > bill.balanceDue) {
            toast.error("Invalid payment amount.");
            return;
        }
        setRecording(true);
        try {
            await recordPurchaseBillPayment(id, { amount: payAmount, mode: payMode, reference: payRef, note: payNote });
            await loadBill();
            setShowPaymentModal(false);
            setPayRef(""); setPayNote("");
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setRecording(false);
        }
    };

    const generatePDF = () => {
        if (!bill) return;
        const doc = new jsPDF();

        doc.setFontSize(22);
        doc.setTextColor(40, 40, 40);
        doc.text("PURCHASE BILL", 14, 22);

        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text(`Bill No: ${bill.billNumber}`, 14, 32);
        if (bill.vendorBillNo) doc.text(`Vendor Ref: ${bill.vendorBillNo}`, 14, 38);
        doc.text(`Date: ${new Date(bill.date).toLocaleDateString()}`, 14, bill.vendorBillNo ? 44 : 38);

        doc.setFontSize(11);
        doc.setTextColor(0, 0, 0);
        doc.text("Vendor:", 120, 32);
        doc.setFontSize(12);
        const vendorName = bill.client?.companyName || bill.client?.person?.name || "Vendor";
        doc.text(vendorName, 120, 38);
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        if (bill.client?.gstin) doc.text(`GSTIN: ${bill.client.gstin}`, 120, 44);

        const R = "Rs. ";
        const tableBody = (bill.items || []).map((item: any) => {
            const gstAmt = (item.cgstAmount || 0) + (item.sgstAmount || 0) + (item.igstAmount || 0);
            return [
                item.description,
                `${item.quantity} ${item.unit || ''}`,
                `${R}${item.rate?.toFixed(2)}`,
                `${item.gstRate || 0}%`,
                `${R}${gstAmt.toFixed(2)}`,
                `${R}${item.totalAmount?.toFixed(2)}`
            ];
        });

        autoTable(doc, {
            startY: 60,
            head: [['Item', 'Qty', 'Rate', 'GST %', 'GST Amt', 'Total']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [234, 88, 12], textColor: 255, fontStyle: 'bold' },
            styles: { fontSize: 9 },
        });

        const finalY = (doc as any).lastAutoTable.finalY || 60;
        let y = finalY + 10;
        const rx = 135, vx = 195;
        doc.setFontSize(10);
        doc.setTextColor(80, 80, 80);
        doc.text("Subtotal:", rx, y); doc.text(`${R}${bill.subtotal?.toFixed(2)}`, vx, y, { align: "right" }); y += 7;
        doc.text("CGST:", rx, y); doc.text(`${R}${bill.cgstAmount?.toFixed(2)}`, vx, y, { align: "right" }); y += 7;
        doc.text("SGST:", rx, y); doc.text(`${R}${bill.sgstAmount?.toFixed(2)}`, vx, y, { align: "right" }); y += 7;
        doc.line(rx, y - 3, vx, y - 3);
        doc.setFontSize(12);
        doc.setTextColor(0, 0, 0);
        doc.setFont("helvetica", "bold");
        doc.text("Grand Total:", rx, y + 2); doc.text(`${R}${bill.grandTotal?.toFixed(2)}`, vx, y + 2, { align: "right" });
        if (bill.notes) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            doc.text("Notes:", 14, y + 15);
            doc.setTextColor(0, 0, 0);
            doc.text(doc.splitTextToSize(bill.notes, 100), 14, y + 21);
        }
        doc.save(`PurchaseBill_${bill.billNumber}.pdf`);
        toast.success("Purchase Bill PDF Downloaded Successfully");
    };

    const STATUS_STYLES: Record<string, string> = {
        PAID: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
        UNPAID: "bg-surface-highlight text-text-secondary border-border-base",
        PARTIALLY_PAID: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    };

    if (loading) return <div className="p-12 flex justify-center"><div className="w-10 h-10 rounded-full border-4 border-brand-primary/30 border-t-brand-primary animate-spin" /></div>;
    if (error || !bill) return <div className="p-6 text-rose-500 font-medium">{error || "Bill not found"}</div>;

    return (
        <div className="p-6 max-w-5xl mx-auto space-y-8">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.back()} className="p-2.5 bg-surface border border-border-base hover:bg-surface-hover hover:text-text-primary rounded-xl transition-colors shadow-sm">
                        <ArrowLeft className="w-5 h-5 text-text-secondary" />
                    </button>
                    <div className="p-3 bg-brand-primary/10 rounded-xl border border-brand-primary/20 shadow-sm">
                        <ShoppingCart className="w-6 h-6 text-brand-primary" />
                    </div>
                    <div>
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-3xl font-black text-text-primary tracking-tight">Bill {bill.billNumber}</h1>
                            <span className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-md border ${STATUS_STYLES[bill.status] || STATUS_STYLES.UNPAID}`}>
                                {bill.status?.replace("_", " ")}
                            </span>
                        </div>
                        <p className="text-sm text-text-tertiary">{new Date(bill.date).toLocaleDateString()}{bill.vendorBillNo ? ` · Vendor Ref: ${bill.vendorBillNo}` : ''}</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    {bill.status !== 'PAID' && (
                        <button onClick={() => setShowPaymentModal(true)}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-black uppercase tracking-widest hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]">
                            <IndianRupee className="w-4 h-4" /> Record Payment
                        </button>
                    )}
                    <button onClick={generatePDF} className="p-2.5 bg-surface rounded-xl flex items-center justify-center border border-border-base hover:bg-surface-hover hover:text-text-primary text-text-secondary shadow-sm transition-colors" title="Download PDF">
                        <Download className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Bill Document */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-surface rounded-3xl p-8 border border-border-base shadow-sm">
                        {/* Meta */}
                        <div className="flex flex-col sm:flex-row justify-between gap-6 mb-8 pb-8 border-b border-border-base">
                            <div>
                                <h3 className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mb-3">Vendor</h3>
                                <p className="text-lg font-bold text-text-primary">{bill.client?.companyName || bill.client?.person?.name}</p>
                                {bill.client?.gstin && <p className="text-xs font-semibold text-text-secondary font-mono mt-1.5 pt-1 border-t border-border-base w-max">GSTIN: {bill.client.gstin}</p>}
                                {bill.client?.phone && <p className="text-sm text-text-secondary mt-1">{bill.client.phone}</p>}
                            </div>
                            <div className="sm:text-right">
                                <h3 className="text-[10px] font-black text-text-tertiary uppercase tracking-widest mb-3">Amount Due</h3>
                                <p className="text-3xl font-black font-mono text-amber-500">Rs. {bill.balanceDue?.toFixed(2)}</p>
                                {bill.dueDate && <p className="text-text-secondary text-sm font-medium mt-1">Due: {new Date(bill.dueDate).toLocaleDateString()}</p>}
                            </div>
                        </div>

                        {/* Items Table */}
                        <div className="overflow-x-auto mb-8">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-surface-highlight border-b border-border-base">
                                    <tr>
                                        <th className="p-3 font-bold text-text-secondary">Item</th>
                                        <th className="p-3 font-bold text-text-secondary text-right">Qty</th>
                                        <th className="p-3 font-bold text-text-secondary text-right">Rate</th>
                                        <th className="p-3 font-bold text-text-secondary text-right">GST</th>
                                        <th className="p-3 font-bold text-text-secondary text-right">Amount</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border-base">
                                    {bill.items?.map((item: any) => {
                                        const gstAmt = (item.cgstAmount || 0) + (item.sgstAmount || 0) + (item.igstAmount || 0);
                                        return (
                                            <tr key={item.id}>
                                                <td className="p-4 align-top">
                                                    <p className="font-bold text-sm tracking-tight text-text-primary">{item.description}</p>
                                                    {item.sku && <p className="text-xs text-text-tertiary font-medium">SKU: {item.sku}</p>}
                                                    {item.product && <p className="text-[10px] font-bold tracking-widest uppercase mt-1 inline-block bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded border border-emerald-500/20 shadow-sm">Stock added IN</p>}
                                                </td>
                                                <td className="p-4 align-top text-right font-mono text-text-secondary font-semibold text-sm">{item.quantity} {item.unit}</td>
                                                <td className="p-4 align-top text-right font-mono text-text-secondary font-semibold text-sm">Rs. {item.rate?.toFixed(2)}</td>
                                                <td className="p-4 align-top text-right leading-tight">
                                                    <div className="font-mono font-bold text-text-secondary text-sm">{item.gstRate || 0}%</div>
                                                    <div className="font-mono font-medium text-text-tertiary text-xs">Rs. {gstAmt.toFixed(2)}</div>
                                                </td>
                                                <td className="p-4 align-top text-right font-mono font-black text-text-primary text-sm tracking-tight">Rs. {item.totalAmount?.toFixed(2)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals */}
                        <div className="flex justify-end">
                            <div className="w-full max-w-xs bg-surface-highlight rounded-2xl p-6 border border-border-base space-y-3">
                                <div className="flex justify-between text-sm">
                                    <span className="font-bold text-text-secondary">Subtotal</span>
                                    <span className="font-mono font-bold tracking-tight text-text-primary">Rs. {bill.subtotal?.toFixed(2)}</span>
                                </div>
                                {(bill.cgstAmount || 0) > 0 && (
                                    <div className="flex justify-between text-sm">
                                        <span className="font-bold text-text-tertiary">CGST</span>
                                        <span className="font-mono font-semibold text-text-secondary">Rs. {bill.cgstAmount?.toFixed(2)}</span>
                                    </div>
                                )}
                                {(bill.sgstAmount || 0) > 0 && (
                                    <div className="flex justify-between text-sm">
                                        <span className="font-bold text-text-tertiary">SGST</span>
                                        <span className="font-mono font-semibold text-text-secondary">Rs. {bill.sgstAmount?.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="h-px bg-border-base border-dashed my-2" />
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-black tracking-widest text-text-tertiary uppercase">Grand Total</span>
                                    <span className="text-2xl font-black font-mono tracking-tighter text-brand-primary">Rs. {bill.grandTotal?.toFixed(2)}</span>
                                </div>
                            </div>
                        </div>

                        {bill.notes && (
                            <div className="mt-6 pt-6 border-t border-border-base">
                                <h4 className="text-xs font-bold text-text-tertiary uppercase tracking-wider mb-1">Notes</h4>
                                <p className="text-sm text-text-secondary">{bill.notes}</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: Payment Summary + History */}
                <div className="space-y-6">
                    <div className="bg-surface rounded-3xl p-6 sm:p-8 border border-border-base shadow-sm">
                        <h3 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-6">Payment Summary</h3>
                        <div className="space-y-5">
                            <div>
                                <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-2">Total Paid</p>
                                <p className="text-3xl font-black font-mono tracking-tight text-emerald-500">Rs. {(bill.amountPaid || 0).toFixed(2)}</p>
                            </div>
                            <div className="w-full h-px bg-border-base border-dashed" />
                            <div>
                                <p className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-2">Balance Due</p>
                                <p className="text-3xl font-black font-mono tracking-tight text-amber-500">Rs. {(bill.balanceDue || 0).toFixed(2)}</p>
                            </div>
                            <div className="w-full bg-surface-highlight border border-border-base rounded-full h-2.5 overflow-hidden shadow-inner">
                                <div className="bg-emerald-500 h-full rounded-full transition-all duration-500 shadow-md"
                                    style={{ width: `${Math.min(100, ((bill.amountPaid || 0) / (bill.grandTotal || 1)) * 100)}%` }} />
                            </div>
                            <p className="text-xs font-bold tracking-widest text-text-tertiary text-right">
                                {(((bill.amountPaid || 0) / (bill.grandTotal || 1)) * 100).toFixed(1)}% PAID
                            </p>
                        </div>
                    </div>

                    {bill.payments && bill.payments.length > 0 && (
                        <div className="bg-surface rounded-3xl p-6 sm:p-8 border border-border-base shadow-sm">
                            <h3 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-6 flex items-center justify-between">
                                Payments Made
                                <span className="text-xs bg-surface-highlight border border-border-base text-text-secondary px-2.5 py-1 rounded-md">{bill.payments.length}</span>
                            </h3>
                            <div className="space-y-5">
                                {bill.payments.map((p: any) => (
                                    <div key={p.id} className="relative pl-5 border-l-2 border-brand-primary/20 py-1">
                                        <div className="absolute -left-[5px] top-2 w-2 h-2 rounded-full bg-brand-primary" />
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <p className="font-black font-mono tracking-tight text-text-primary text-sm mb-1.5">Rs. {p.amount.toFixed(2)}</p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-[10px] uppercase tracking-widest bg-brand-primary/10 text-brand-primary font-bold px-2 py-0.5 rounded-md border border-brand-primary/20">{p.mode}</span>
                                                    <span className="text-xs font-semibold text-text-tertiary">{new Date(p.date).toLocaleDateString()}</span>
                                                </div>
                                            </div>
                                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                        </div>
                                        {p.reference && <p className="text-xs font-medium text-text-secondary mt-2">Ref: {p.reference}</p>}
                                        {p.note && <p className="text-[10px] font-bold tracking-widest text-text-tertiary mt-1.5 p-2 bg-surface-highlight rounded border border-border-base">"{p.note}"</p>}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Record Payment Modal */}
            {showPaymentModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
                    <div className="bg-surface w-full max-w-md rounded-3xl border border-border-base p-6 sm:p-8 shadow-2xl">
                        <h3 className="text-2xl font-black tracking-tight text-text-primary mb-1">Record Payment</h3>
                        <p className="text-xs font-bold text-text-tertiary mb-6">Creates a Cash Out transaction in your cashflow ledger</p>
                        <form onSubmit={handleRecordPayment} className="space-y-5">
                            <div>
                                <label className="block text-[10px] font-black text-text-secondary uppercase tracking-widest mb-2">Amount (Rs. )</label>
                                <input type="number" min="1" max={bill.balanceDue} step="0.01" value={payAmount}
                                    onChange={e => setPayAmount(Number(e.target.value))}
                                    className="w-full bg-surface-highlight border border-border-base rounded-xl px-4 py-3 text-2xl font-mono font-black text-text-primary focus:outline-none focus:bg-surface focus:border-brand-primary" required />
                                <p className="text-[10px] font-bold tracking-widest text-text-tertiary mt-2 text-right">MAX: Rs. {bill.balanceDue?.toFixed(2)}</p>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-text-secondary uppercase tracking-widest mb-2">Payment Mode</label>
                                <select value={payMode} onChange={e => setPayMode(e.target.value)}
                                    className="w-full bg-surface-highlight border border-border-base rounded-xl px-4 py-3 text-sm font-bold text-text-primary focus:outline-none focus:bg-surface focus:border-brand-primary appearance-none">
                                    <option value="CASH">Cash</option>
                                    <option value="BANK_TRANSFER">Bank Transfer</option>
                                    <option value="UPI">UPI</option>
                                    <option value="CHEQUE">Cheque</option>
                                    <option value="CREDIT_CARD">Credit Card</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-text-secondary uppercase tracking-widest mb-2">Reference (Optional)</label>
                                <input type="text" placeholder="Cheque #, UTR, Txn ID..." value={payRef}
                                    onChange={e => setPayRef(e.target.value)}
                                    className="w-full bg-surface-highlight border border-border-base rounded-xl px-4 py-3 text-sm text-text-primary focus:outline-none focus:bg-surface focus:border-brand-primary placeholder:text-text-tertiary font-medium" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-text-secondary uppercase tracking-widest mb-2">Note (Optional)</label>
                                <textarea rows={2} value={payNote} onChange={e => setPayNote(e.target.value)}
                                    className="w-full bg-surface-highlight border border-border-base rounded-xl px-4 py-3 text-sm text-text-primary focus:outline-none focus:bg-surface focus:border-brand-primary resize-none placeholder:text-text-tertiary font-medium" />
                            </div>
                            <div className="flex gap-4 pt-5 border-t border-border-base">
                                <button type="button" onClick={() => setShowPaymentModal(false)}
                                    className="flex-1 py-3 text-xs uppercase tracking-widest rounded-xl text-text-secondary font-black bg-surface-highlight border border-border-base hover:bg-surface-hover hover:text-text-primary transition-colors">
                                    Cancel
                                </button>
                                <button type="submit" disabled={recording}
                                    className="flex-[2] py-3 text-xs uppercase tracking-widest rounded-xl bg-brand-primary text-white font-black hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)] disabled:opacity-50 flex items-center justify-center gap-2">
                                    {recording ? <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" /> : (
                                        <><CheckCircle2 className="w-5 h-5" /> Save Payment</>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
