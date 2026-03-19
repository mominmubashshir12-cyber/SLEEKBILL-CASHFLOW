"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import {
    ArrowLeft, Download, IndianRupee, CheckCircle2,
    X, Loader2, Clock, AlertCircle, FileText
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { toast } from "sonner";
async function getLogoBase64(): Promise<string | null> {
    try {
        const res = await fetch("/horizon-logo.png");
        const blob = await res.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
        });
    } catch { return null; }
}

const API = "http://localhost:3456/api";

// ─── Types ─────────────────────────────────────────────────────────────────────
interface InvoiceItem {
    id: number;
    description: string;
    sku?: string;
    hsnCode?: string;
    quantity: number;
    unit?: string;
    rate: number;
    discountPercent: number;
    gstRate: number;
    taxableAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalAmount: number;
}

interface Payment {
    id: number;
    date: string;
    amount: number;
    mode: string;
    reference?: string;
    note?: string;
}

interface Invoice {
    id: number;
    invoiceNumber: string;
    date: string;
    dueDate?: string;
    status: string;
    subtotal: number;
    discountAmount: number;
    taxableAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalTax: number;
    totalAmount: number;
    roundOff: number;
    grandTotal: number;
    amountPaid: number;
    balanceDue: number;
    notes?: string;
    terms?: string;
    placeOfSupply?: string;
    client?: {
        id: number;
        companyName?: string;
        person?: { name: string };
        gstin?: string;
        pan?: string;
        phone?: string;
        email?: string;
        address?: string;
        city?: string;
        state?: string;
        pincode?: string;
    };
    items?: InvoiceItem[];
    payments?: Payment[];
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n: number) => {
    // Safe numeric formatting for jsPDF (avoids Unicode glitches from toLocaleString)
    const parts = n.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
};

const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

function statusBadge(status: string, dueDate?: string) {
    const isOverdue = status !== "PAID" && status !== "CANCELLED" && dueDate && new Date(dueDate) < new Date();
    const effective = isOverdue ? "OVERDUE" : status;
    const map: Record<string, string> = {
        PAID: "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20",
        PARTIALLY_PAID: "bg-amber-500/10 text-amber-500 border border-amber-500/20",
        UNPAID: "bg-surface-highlight text-text-secondary border border-border-base",
        OVERDUE: "bg-rose-500/10 text-rose-500 border border-rose-500/20",
        CANCELLED: "bg-surface-highlight text-text-tertiary border border-border-base",
    };
    return { cls: map[effective] || map.UNPAID, label: effective.replace("_", " ") };
}

// ─── Amount in words ───────────────────────────────────────────────────────────
function amountInWords(amount: number): string {
    const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

    function toWords(n: number): string {
        if (n === 0) return "";
        if (n < 20) return ones[n] + " ";
        if (n < 100) return tens[Math.floor(n / 10)] + " " + (n % 10 ? ones[n % 10] + " " : "");
        if (n < 1000) return ones[Math.floor(n / 100)] + " Hundred " + toWords(n % 100);
        if (n < 100000) return toWords(Math.floor(n / 1000)) + "Thousand " + toWords(n % 1000);
        if (n < 10000000) return toWords(Math.floor(n / 100000)) + "Lakh " + toWords(n % 100000);
        return toWords(Math.floor(n / 10000000)) + "Crore " + toWords(n % 10000000);
    }

    const rupees = Math.floor(amount);
    const paise = Math.round((amount - rupees) * 100);
    let result = toWords(rupees).trim() + " Rupees";
    if (paise > 0) result += " and " + toWords(paise).trim() + " Paise";
    return result + " Only";
}

// ─── PDF Generation ────────────────────────────────────────────────────────────
async function generatePDF(invoice: Invoice) {
    const logoB64 = await getLogoBase64();
    let biz: any = {};
    try {
        const r = await fetch(`${API}/business-profile`);
        if (r.ok) biz = await r.json();
    } catch { }

    // Ensure we have a business name and GSTIN even if fetch fails
    const bizName = biz.businessName || "HORIZON I.T. SOLUTIONS";
    const bizGST = biz.gstin || "27BRTPM3917R1ZP";
    const bizAddrStr = [biz.address, biz.city, biz.state].filter(Boolean).join(", ") || "Maharashtra, India";

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const clientName = invoice.client?.companyName || invoice.client?.person?.name || "Client";
    const isInterState = (invoice.igstAmount || 0) > 0;

    // Colors for B&W-friendly printing
    const navy: [number, number, number] = [17, 24, 39];      // Dark text
    const darkGray: [number, number, number] = [55, 65, 81];   // Secondary text  
    const medGray: [number, number, number] = [107, 114, 128]; // Tertiary text
    const lightGray: [number, number, number] = [243, 244, 246]; // Table header bg
    const borderGray: [number, number, number] = [209, 213, 219]; // Lines

    // ── Header (white background, navy text) ──
    let y = 14;

    // Logo if exists
    if (logoB64) {
        try { doc.addImage(logoB64, "PNG", 14, 6, 20, 20); } catch { }
        // Move text if logo is present
    }

    // Company name
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...navy);
    doc.text(bizName.toUpperCase(), logoB64 ? 38 : 14, 14);

    // Company details
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...medGray);
    doc.text(`${bizAddrStr}  |  GSTIN: ${bizGST}`, logoB64 ? 38 : 14, 20);

    // "TAX INVOICE" title on the right
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...navy);
    doc.text("TAX INVOICE", W - 14, 14, { align: "right" });

    // Invoice meta (right side)
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...darkGray);
    doc.text(`No: ${invoice.invoiceNumber}`, W - 14, 21, { align: "right" });
    doc.text(`Date: ${fmtDate(invoice.date)}`, W - 14, 26, { align: "right" });
    if (invoice.dueDate) doc.text(`Due: ${fmtDate(invoice.dueDate)}`, W - 14, 31, { align: "right" });

    // Separator line
    y = 36;
    doc.setDrawColor(...borderGray);
    doc.setLineWidth(0.4);
    doc.line(14, y, W - 14, y);

    // ── Billed To / Supply Details ──
    y = 42;
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...medGray);
    doc.text("BILLED TO", 14, y);
    doc.text("PLACE OF SUPPLY", W / 2 + 10, y);

    y += 5;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...navy);
    doc.text(clientName.toUpperCase(), 14, y);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...navy);
    doc.text(invoice.placeOfSupply || "Maharashtra", W / 2 + 10, y);
    doc.setFontSize(7);
    doc.setTextColor(...medGray);
    doc.text(isInterState ? "Inter-state (IGST)" : "Intra-state (CGST + SGST)", W / 2 + 10, y + 4);

    let clientY = y + 5;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...darkGray);
    if (invoice.client?.gstin) { doc.text(`GSTIN: ${invoice.client.gstin}`, 14, clientY); clientY += 4; }
    if (invoice.client?.address) {
        const addr = doc.splitTextToSize(invoice.client.address, 85);
        doc.text(addr, 14, clientY); clientY += addr.length * 4;
    }
    if (invoice.client?.city || invoice.client?.state) {
        doc.text([invoice.client?.city, invoice.client?.state, invoice.client?.pincode].filter(Boolean).join(", "), 14, clientY);
        clientY += 4;
    }
    if (invoice.client?.phone) { doc.text(`Ph: ${invoice.client.phone}`, 14, clientY); clientY += 4; }

    // ── Items Table ──
    const tableStartY = Math.max(clientY + 6, 80);

    const itemRows = (invoice.items || []).map((item, i) => [
        { content: String(i + 1), styles: { halign: "center" as const } },
        { content: item.description + (item.sku ? `\nSKU: ${item.sku}` : ""), styles: { fontStyle: "bold" as const } },
        item.hsnCode || "—",
        `${item.quantity} ${item.unit || "NOS"}`,
        `Rs. ${fmt(item.rate)}`,
        item.discountPercent > 0 ? `${item.discountPercent}%` : "—",
        `Rs. ${fmt(item.taxableAmount)}`,
        isInterState ? `Rs. ${fmt(item.igstAmount)}` : `Rs. ${fmt(item.cgstAmount)}\nRs. ${fmt(item.sgstAmount)}`,
        { content: `Rs. ${fmt(item.totalAmount)}`, styles: { fontStyle: "bold" as const } },
    ]);

    autoTable(doc, {
        startY: tableStartY,
        head: [["#", "Description", "HSN", "Qty", "Rate", "Disc.",
            "Taxable", isInterState ? "IGST" : "CGST/SGST", "Total"]],
        body: itemRows,
        theme: "grid",
        headStyles: {
            fillColor: lightGray,
            textColor: navy,
            fontSize: 7,
            fontStyle: "bold",
            halign: "center",
            lineColor: borderGray,
            lineWidth: 0.2,
        },
        alternateRowStyles: {
            fillColor: [252, 252, 252]
        },
        styles: {
            fontSize: 7.5, cellPadding: 2, valign: "middle",
            textColor: darkGray, lineColor: borderGray, lineWidth: 0.15,
        },
        columnStyles: {
            0: { cellWidth: 7 },
            1: { cellWidth: 44 },
            2: { halign: "center" },
            3: { halign: "center" },
            4: { halign: "right" },
            5: { halign: "center" },
            6: { halign: "right" },
            7: { halign: "right" },
            8: { halign: "right", fontStyle: "bold", textColor: navy },
        },
    });

    const afterTable = (doc as any).lastAutoTable.finalY + 6;

    // ── Totals (right-aligned, no dark backgrounds) ──
    const totalsX = W - 78;
    let ty = afterTable;

    function totalsRow(label: string, value: string, bold = false, textColor?: [number, number, number]) {
        doc.setFontSize(bold ? 9 : 7.8);
        doc.setFont("helvetica", bold ? "bold" : "normal");
        const c = textColor || (bold ? navy : darkGray);
        doc.setTextColor(...c);
        doc.text(label, totalsX, ty);
        doc.text(value, W - 14, ty, { align: "right" });
        ty += bold ? 6.5 : 5;
    }

    // Separator above Subtotal
    doc.setDrawColor(...borderGray);
    doc.setLineWidth(0.2);
    doc.line(totalsX - 2, ty - 5, W - 12, ty - 5);

    totalsRow("Subtotal Value", `Rs. ${fmt(invoice.subtotal)}`);
    if (invoice.discountAmount > 0) totalsRow("Discount (-) ", `Rs. ${fmt(invoice.discountAmount)}`);
    totalsRow("Total Taxable Value", `Rs. ${fmt(invoice.taxableAmount)}`);
    if (isInterState) {
        totalsRow("Integrated Tax (IGST)", `Rs. ${fmt(invoice.igstAmount)}`);
    } else {
        if (invoice.cgstAmount > 0) totalsRow("Central Tax (CGST)", `Rs. ${fmt(invoice.cgstAmount)}`);
        if (invoice.sgstAmount > 0) totalsRow("State Tax (SGST)", `Rs. ${fmt(invoice.sgstAmount)}`);
    }
    totalsRow("Total Tax Amount", `Rs. ${fmt(invoice.totalTax)}`);
    if (invoice.roundOff !== 0) totalsRow("Round Off", `Rs. ${fmt(invoice.roundOff)}`);

    // Grand Total — simple bold line, NO dark rectangle
    ty += 2;
    doc.setDrawColor(...navy);
    doc.setLineWidth(0.6);
    doc.line(totalsX - 2, ty - 4, W - 12, ty - 4);
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...navy);
    doc.text("GRAND TOTAL:", totalsX, ty + 1);
    doc.text(`Rs. ${fmt(invoice.grandTotal)}`, W - 14, ty + 1, { align: "right" });
    ty += 10;

    // Amount in words
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(...medGray);
    doc.text(`Amount in Words: ${amountInWords(invoice.grandTotal)}`, 14, ty);
    ty += 6;

    // Payment status
    if (invoice.amountPaid > 0) {
        doc.setFontSize(7.5);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(...navy);
        doc.text(`PAID: Rs. ${fmt(invoice.amountPaid)}`, 14, ty);
        if (invoice.balanceDue > 0) {
            doc.setTextColor(220, 38, 38);
            doc.text(`UNPAID BALANCE: Rs. ${fmt(invoice.balanceDue)}`, 60, ty);
        }
        ty += 6;
    }

    // Notes & Terms
    if (invoice.notes || invoice.terms) {
        doc.setDrawColor(...borderGray);
        doc.setLineWidth(0.2);
        doc.line(14, ty, W - 14, ty);
        ty += 5;
        if (invoice.notes) {
            doc.setFontSize(6.5);
            doc.setFont("helvetica", "bold");
            doc.setTextColor(...medGray);
            doc.text("NOTES", 14, ty); ty += 4;
            doc.setFont("helvetica", "normal");
            doc.setTextColor(...darkGray);
            const n = doc.splitTextToSize(invoice.notes, W - 100);
            doc.text(n, 14, ty); ty += n.length * 3.8 + 2;
        }
    }

    // Signature Area    // Signature box
    const sigX = W - 62;
    const sigY = Math.max(ty + 25, afterTable + (invoice.notes ? 15 : 20));
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...medGray);
    doc.text("For " + bizName.toUpperCase(), sigX, sigY);
    doc.setDrawColor(...borderGray);
    doc.line(sigX, sigY + 15, W - 14, sigY + 15);
    doc.text("Authorised Signatory", sigX, sigY + 19);

    // Footer — simple text, no dark band
    const pageH = doc.internal.pageSize.getHeight();
    doc.setTextColor(...medGray);
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "normal");
    doc.text("This is a computer-generated document and does not require a physical signature.", W / 2, pageH - 10, { align: "center" });

    doc.save(`Invoice_.pdf`);
    toast.success("Invoice PDF Downloaded Successfully");
}

// ─── Main Component ─────────────────────────────────────────────────────────────
export default function InvoiceDetailView({ id: idProp }: { id: string }) {
    const router = useRouter();
    const id = Number(idProp);

    const [invoice, setInvoice] = useState<Invoice | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Payment modal
    const [showModal, setShowModal] = useState(false);
    const [payAmount, setPayAmount] = useState(0);
    const [payDate, setPayDate] = useState(new Date().toISOString().split("T")[0]);
    const [payMode, setPayMode] = useState("CASH");
    const [payRef, setPayRef] = useState("");
    const [payNote, setPayNote] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => { load(); }, [id]);

    async function load() {
        try {
            setLoading(true);
            const res = await fetch(`${API}/invoices/${id}`);
            if (!res.ok) throw new Error("Invoice not found");
            const data = await res.json();
            setInvoice(data);
            setPayAmount(data.balanceDue);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    async function handlePayment(e: React.FormEvent) {
        e.preventDefault();
        if (!invoice || payAmount <= 0) return;
        setSaving(true);
        try {
            const res = await fetch(`${API}/invoices/${id}/record-payment`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount: payAmount, date: payDate, mode: payMode, reference: payRef || undefined, note: payNote || undefined }),
            });
            if (!res.ok) throw new Error("Failed to record payment");
            setShowModal(false);
            setPayRef(""); setPayNote("");
            await load();
        } catch (e: any) {
            toast.error(e.message);
        } finally {
            setSaving(false);
        }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-10 h-10 border-4 border-brand-primary/30 border-t-brand-primary rounded-full animate-spin" />
        </div>
    );
    if (error || !invoice) return (
        <div className="p-8 text-rose-500 font-mono font-medium bg-rose-500/10 rounded-2xl border border-rose-500/20">{error || "Invoice not found"}</div>
    );

    const { cls: statusCls, label: statusLabel } = statusBadge(invoice.status, invoice.dueDate);
    const clientName = invoice.client?.companyName || invoice.client?.person?.name || "—";
    const isInterState = (invoice.igstAmount || 0) > 0;
    const canPay = invoice.status !== "PAID" && invoice.status !== "CANCELLED" && invoice.balanceDue > 0;
    const paidPct = invoice.grandTotal > 0 ? Math.min(100, (invoice.amountPaid / invoice.grandTotal) * 100) : 0;

    // Build per-rate GST breakdown for tax summary table
    const gstBreakdown: Record<number, { taxable: number; cgst: number; sgst: number; igst: number }> = {};
    (invoice.items || []).forEach(item => {
        if (!gstBreakdown[item.gstRate]) gstBreakdown[item.gstRate] = { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
        gstBreakdown[item.gstRate].taxable += item.taxableAmount;
        gstBreakdown[item.gstRate].cgst += item.cgstAmount;
        gstBreakdown[item.gstRate].sgst += item.sgstAmount;
        gstBreakdown[item.gstRate].igst += item.igstAmount;
    });

    return (
        <div className="space-y-6 pb-20">

            {/* ── Top Bar ──────────────────────────────────────────────────── */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.push("/invoices")}
                        className="p-2.5 rounded-xl bg-surface-highlight border border-border-base hover:bg-surface-hover transition-colors">
                        <ArrowLeft className="w-5 h-5 text-text-secondary" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-2xl font-black text-text-primary tracking-tight">Invoice {invoice.invoiceNumber}</h1>
                            <span className={`px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase shadow-sm ${statusCls}`}>{statusLabel}</span>
                            {invoice.dueDate && invoice.status !== "PAID" && new Date(invoice.dueDate) < new Date() && (
                                <span className="flex items-center gap-1.5 text-xs font-bold text-rose-500 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
                                    <AlertCircle className="w-3.5 h-3.5" /> OVERDUE
                                </span>
                            )}
                        </div>
                        <p className="text-xs font-bold tracking-widest text-text-tertiary mt-1.5 uppercase">
                            {fmtDate(invoice.date)}{invoice.dueDate ? ` · Due ${fmtDate(invoice.dueDate)}` : ""}
                        </p>
                    </div>
                </div>

                <div className="flex gap-3">
                    <button onClick={() => generatePDF(invoice)}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-border-base bg-surface-highlight text-text-secondary text-xs font-bold tracking-widest uppercase hover:bg-surface-hover transition-colors shadow-sm">
                        <Download className="w-4 h-4" /> Download PDF
                    </button>
                    {canPay && (
                        <button onClick={() => { setPayAmount(invoice.balanceDue); setShowModal(true); }}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-brand-primary text-white text-xs font-black tracking-widest uppercase hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]">
                            <IndianRupee className="w-4 h-4" /> Record Payment
                        </button>
                    )}
                </div>
            </div>

            {/* ── Two Column Layout ─────────────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* ── Left: Invoice Document ─────────────────────────────────── */}
                <div className="lg:col-span-2 space-y-5">

                    {/* Business / Client Header */}
                    <div className="bg-surface rounded-3xl border border-border-base p-8 shadow-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            {/* Billed To */}
                            <div className="space-y-1">
                                <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 border-b border-border-base pb-2 text-left">Billed To</p>
                                <p className="text-lg font-black text-text-primary tracking-tight">{clientName}</p>
                                {invoice.client?.gstin && <p className="text-xs text-text-secondary font-mono font-medium mt-1.5">GSTIN: {invoice.client.gstin}</p>}
                                {invoice.client?.pan && <p className="text-xs text-text-secondary font-mono font-medium">PAN: {invoice.client.pan}</p>}
                                {invoice.client?.address && <p className="text-xs text-text-secondary mt-1.5 leading-relaxed">{invoice.client.address}</p>}
                                {(invoice.client?.city || invoice.client?.state) && (
                                    <p className="text-xs text-text-secondary leading-relaxed">
                                        {[invoice.client.city, invoice.client.state, invoice.client.pincode].filter(Boolean).join(", ")}
                                    </p>
                                )}
                                {invoice.client?.phone && <p className="text-xs text-text-secondary mt-1">{invoice.client.phone}</p>}
                            </div>

                            {/* Invoice Meta */}
                            <div className="sm:text-right space-y-2">
                                <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 border-b border-border-base pb-2 sm:text-right">Invoice Details</p>
                                <div className="text-xs text-text-secondary space-y-2.5">
                                    <div className="flex sm:justify-end justify-between gap-3"><span className="text-text-tertiary uppercase tracking-widest font-bold text-[10px] mt-0.5">Number</span><span className="text-brand-primary font-mono font-black text-sm bg-brand-primary/10 px-2 rounded-md">{invoice.invoiceNumber}</span></div>
                                    <div className="flex sm:justify-end justify-between gap-3"><span className="text-text-tertiary uppercase tracking-widest font-bold text-[10px] mt-0.5">Date</span><span className="text-text-primary font-bold">{fmtDate(invoice.date)}</span></div>
                                    {invoice.dueDate && <div className="flex sm:justify-end justify-between gap-3"><span className="text-text-tertiary uppercase tracking-widest font-bold text-[10px] mt-0.5">Due</span><span className="text-text-primary font-bold">{fmtDate(invoice.dueDate)}</span></div>}
                                    {invoice.placeOfSupply && <div className="flex sm:justify-end justify-between gap-3"><span className="text-text-tertiary uppercase tracking-widest font-bold text-[10px] mt-0.5">Supply</span><span className="text-text-primary font-bold truncate max-w-[150px]">{invoice.placeOfSupply}</span></div>}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Line Items */}
                    <div className="bg-surface rounded-3xl border border-border-base overflow-hidden shadow-sm">
                        <div className="px-6 py-5 border-b border-border-base bg-surface-highlight flex justify-between items-center">
                            <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase">Line Items</p>
                            <span className="text-[10px] font-black tracking-widest text-text-tertiary uppercase bg-surface px-3 py-1.5 rounded-full border border-border-base">{invoice.items?.length || 0} items</span>
                        </div>
                        <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-surface border-b border-border-base text-[10px] font-black tracking-widest text-text-tertiary uppercase">
                                        <th className="text-left px-5 py-4 min-w-[200px]">Description</th>
                                        <th className="text-center px-4 py-4 w-24">HSN</th>
                                        <th className="text-right px-4 py-4 w-24">Qty</th>
                                        <th className="text-right px-4 py-4 w-32">Rate</th>
                                        <th className="text-right px-4 py-4 w-20">Disc%</th>
                                        <th className="text-center px-4 py-4 w-20">GST%</th>
                                        <th className="text-right px-4 py-4 w-32">Taxable</th>
                                        {isInterState
                                            ? <th className="text-right px-4 py-4 w-32">IGST</th>
                                            : <><th className="text-right px-4 py-4 w-28">CGST</th><th className="text-right px-4 py-4 w-28">SGST</th></>
                                        }
                                        <th className="text-right px-5 py-4 w-32">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {(invoice.items || []).map(item => (
                                        <tr key={item.id} className="border-b border-border-base last:border-0 hover:bg-surface-hover/50 transition-colors">
                                            <td className="px-5 py-4">
                                                <p className="font-bold text-text-primary tracking-tight">{item.description}</p>
                                                {item.sku && <p className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase mt-1">SKU: {item.sku}</p>}
                                            </td>
                                            <td className="px-4 py-4 text-center text-text-secondary font-mono font-bold text-xs">{item.hsnCode || "—"}</td>
                                            <td className="px-4 py-4 text-right text-text-primary font-mono font-bold">{item.quantity} <span className="text-text-tertiary text-xs ml-1">{item.unit}</span></td>
                                            <td className="px-4 py-4 text-right text-text-primary font-mono font-medium">Rs. {fmt(item.rate)}</td>
                                            <td className="px-4 py-4 text-right text-text-secondary font-medium">{item.discountPercent || 0}%</td>
                                            <td className="px-4 py-4 text-center">
                                                <span className="px-2 py-1 bg-surface-highlight border border-border-base rounded-md text-xs font-bold text-text-secondary tracking-widest">{item.gstRate}%</span>
                                            </td>
                                            <td className="px-4 py-4 text-right text-text-secondary font-mono font-medium">Rs. {fmt(item.taxableAmount)}</td>
                                            {isInterState
                                                ? <td className="px-4 py-4 text-right text-purple-500 font-mono font-bold">Rs. {fmt(item.igstAmount)}</td>
                                                : <>
                                                    <td className="px-4 py-4 text-right text-brand-primary font-mono font-bold">Rs. {fmt(item.cgstAmount)}</td>
                                                    <td className="px-4 py-4 text-right text-brand-primary font-mono font-bold">Rs. {fmt(item.sgstAmount)}</td>
                                                </>
                                            }
                                            <td className="px-5 py-4 text-right text-text-primary font-mono font-black text-sm">Rs. {fmt(item.totalAmount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* GST Rate-wise Breakdown */}
                    {Object.keys(gstBreakdown).length > 0 && (
                        <div className="bg-surface rounded-3xl border border-border-base overflow-hidden shadow-sm">
                            <div className="px-6 py-5 border-b border-border-base bg-surface-highlight">
                                <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase">Tax Summary</p>
                            </div>
                            <div className="overflow-x-auto custom-scrollbar">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-surface border-b border-border-base text-[10px] font-black tracking-widest text-text-tertiary uppercase">
                                            <th className="text-left px-5 py-4">GST Rate</th>
                                            <th className="text-right px-5 py-4">Taxable Amt</th>
                                            {isInterState
                                                ? <th className="text-right px-5 py-4">IGST</th>
                                                : <><th className="text-right px-5 py-4">CGST</th><th className="text-right px-5 py-4">SGST</th></>
                                            }
                                            <th className="text-right px-5 py-4">Total Tax</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {Object.entries(gstBreakdown).map(([rate, vals], i, arr) => (
                                            <tr key={rate} className={`border-border-base hover:bg-surface-hover/50 transition-colors ${i !== arr.length - 1 ? 'border-b' : ''}`}>
                                                <td className="px-5 py-4">
                                                    <span className="px-3 py-1.5 bg-surface-highlight border border-border-base rounded-md text-xs font-bold text-text-secondary tracking-widest">{rate}%</span>
                                                </td>
                                                <td className="px-5 py-4 text-right text-text-secondary font-mono font-bold">Rs. {fmt(vals.taxable)}</td>
                                                {isInterState
                                                    ? <td className="px-5 py-4 text-right text-purple-500 font-mono font-black">Rs. {fmt(vals.igst)}</td>
                                                    : <>
                                                        <td className="px-5 py-4 text-right text-brand-primary font-mono font-black">Rs. {fmt(vals.cgst)}</td>
                                                        <td className="px-5 py-4 text-right text-brand-primary font-mono font-black">Rs. {fmt(vals.sgst)}</td>
                                                    </>
                                                }
                                                <td className="px-5 py-4 text-right text-text-primary font-mono font-black text-sm">
                                                    Rs. {fmt(isInterState ? vals.igst : vals.cgst + vals.sgst)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Totals + Notes */}
                    <div className="bg-surface rounded-3xl border border-border-base p-8 shadow-sm">
                        <div className="flex justify-end">
                            <div className="w-full max-w-sm space-y-3.5 text-sm">
                                <TRow label="Subtotal" value={`Rs. ${fmt(invoice.subtotal)}`} />
                                {invoice.discountAmount > 0 && <TRow label="Discount Applied" value={`-Rs. ${fmt(invoice.discountAmount)}`} cls="text-emerald-500" />}
                                <div className="border-t border-border-base pt-3">
                                    <TRow label="Taxable Amount" value={`Rs. ${fmt(invoice.taxableAmount)}`} bold />
                                </div>
                                <div className="bg-surface-highlight p-5 rounded-2xl border border-border-base space-y-2 mt-3 mb-3">
                                    {isInterState
                                        ? <TRow label="IGST Total" value={`Rs. ${fmt(invoice.igstAmount)}`} cls="text-purple-500" />
                                        : <>
                                            <TRow label="CGST Total" value={`Rs. ${fmt(invoice.cgstAmount)}`} cls="text-brand-primary" />
                                            <TRow label="SGST Total" value={`Rs. ${fmt(invoice.sgstAmount)}`} cls="text-brand-primary" />
                                        </>
                                    }
                                    <div className="border-t border-border-base pt-2 mt-2">
                                        <TRow label="Total Tax Amount" value={`Rs. ${fmt(invoice.totalTax)}`} bold />
                                    </div>
                                </div>
                                {invoice.roundOff !== 0 && <TRow label="Round Off" value={`Rs. ${fmt(invoice.roundOff)}`} cls="text-text-tertiary text-xs" />}
                                <div className="border-t border-border-base pt-5 mt-2">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-text-tertiary font-black tracking-widest text-[10px] uppercase">Grand Total</span>
                                        <span className="text-text-primary font-black text-3xl font-mono tracking-tighter">Rs. {fmt(invoice.grandTotal)}</span>
                                    </div>
                                    <p className="text-[10px] text-text-tertiary text-right tracking-wide uppercase font-bold mt-2 pb-1">{amountInWords(invoice.grandTotal)}</p>
                                </div>
                            </div>
                        </div>

                        {(invoice.notes || invoice.terms) && (
                            <div className="mt-8 pt-8 border-t border-border-base grid grid-cols-1 sm:grid-cols-2 gap-8">
                                {invoice.notes && (
                                    <div className="bg-surface-highlight p-5 rounded-2xl border border-border-base">
                                        <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><FileText className="w-3.5 h-3.5" /> Notes</p>
                                        <p className="text-sm text-text-secondary leading-relaxed font-medium">{invoice.notes}</p>
                                    </div>
                                )}
                                {invoice.terms && (
                                    <div className="bg-surface-highlight p-5 rounded-2xl border border-border-base">
                                        <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><FileText className="w-3.5 h-3.5" /> Terms & Commercials</p>
                                        <p className="text-sm text-text-secondary whitespace-pre-wrap leading-relaxed font-medium">{invoice.terms}</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Right: Payment Sidebar ─────────────────────────────────── */}
                <div className="space-y-6">

                    {/* Payment Summary */}
                    <div className="bg-surface rounded-3xl border border-border-base p-6 shadow-xl sticky top-6">
                        <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-6 border-b border-border-base pb-3">Payment Summary</p>

                        <div className="space-y-5 mb-6">
                            <div>
                                <p className="text-xs font-bold tracking-widest text-text-tertiary uppercase mb-1">Total Invoiced</p>
                                <p className="text-2xl font-black text-text-primary font-mono tracking-tighter">Rs. {fmt(invoice.grandTotal)}</p>
                            </div>
                            <div>
                                <p className="text-xs font-bold tracking-widest text-text-tertiary uppercase mb-1">Amount Paid</p>
                                <p className="text-2xl font-black text-emerald-500 font-mono tracking-tighter">Rs. {fmt(invoice.amountPaid)}</p>
                            </div>
                            {invoice.balanceDue > 0 && (
                                <div className="bg-rose-500/5 rounded-xl border border-rose-500/10 p-4 mt-2">
                                    <p className="text-[10px] font-black tracking-widest text-rose-500/70 uppercase mb-1 text-right">Balance Due</p>
                                    <p className="text-3xl font-black text-rose-500 font-mono tracking-tighter text-right">Rs. {fmt(invoice.balanceDue)}</p>
                                </div>
                            )}
                        </div>

                        {/* Progress bar */}
                        <div className="w-full bg-surface-highlight border border-border-base rounded-full h-3 overflow-hidden shadow-inner p-0.5">
                            <div
                                className="bg-emerald-500 h-full rounded-full transition-all duration-1000 ease-out shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                                style={{ width: `${Math.max(paidPct, 5)}%` }} // Minimum width for visibility
                            />
                        </div>
                        <p className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase mt-3 text-right">{paidPct.toFixed(0)}% settled</p>

                        {canPay && (
                            <button
                                onClick={() => { setPayAmount(invoice.balanceDue); setShowModal(true); }}
                                className="w-full mt-6 flex items-center justify-center gap-2 py-4 rounded-xl bg-brand-primary text-white text-xs tracking-widest font-black uppercase hover:bg-blue-600 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]"
                            >
                                <IndianRupee className="w-4 h-4" /> Record Payment
                            </button>
                        )}
                    </div>

                    {/* Payment History */}
                    {invoice.payments && invoice.payments.length > 0 && (
                        <div className="bg-surface rounded-3xl border border-border-base p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-6 pb-3 border-b border-border-base">
                                <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase">Payment History</p>
                                <span className="text-[10px] font-black tracking-widest text-text-tertiary uppercase bg-surface-highlight border border-border-base px-2.5 py-1 rounded-full">{invoice.payments.length}</span>
                            </div>

                            <div className="space-y-4">
                                {invoice.payments.map(p => (
                                    <div key={p.id} className="flex items-start gap-3.5 p-4 bg-surface-highlight rounded-2xl border border-border-base hover:border-emerald-500/30 transition-colors group">
                                        <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:scale-110 group-hover:bg-emerald-500/20 transition-all">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-mono font-black text-text-primary text-base tracking-tight">Rs. {fmt(p.amount)}</span>
                                                <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface px-2 py-0.5 rounded border border-border-base">
                                                    <Clock className="w-3 h-3 text-text-secondary" />
                                                    {fmtDate(p.date)}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2.5 mt-2.5 flex-wrap">
                                                <span className="px-2 py-1 bg-surface border border-border-base text-text-secondary rounded uppercase tracking-widest text-[9px] font-black">{p.mode}</span>
                                                {p.reference && <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase truncate max-w-[120px]" title={p.reference}>REF: {p.reference}</span>}
                                            </div>
                                            {p.note && <p className="text-xs font-medium text-text-secondary italic mt-2.5 p-2 bg-surface rounded-lg border border-border-base border-dashed leading-relaxed">"{p.note}"</p>}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Record Payment Modal ──────────────────────────────────────── */}
            {showModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setShowModal(false)}>
                    <div className="bg-surface rounded-3xl border border-border-base p-8 w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h2 className="text-2xl font-black text-text-primary tracking-tight">Record Payment</h2>
                                <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mt-1">Invoice {invoice.invoiceNumber}</p>
                            </div>
                            <button onClick={() => setShowModal(false)} className="p-2 hover:bg-surface-highlight rounded-xl transition-colors">
                                <X className="w-5 h-5 text-text-secondary" />
                            </button>
                        </div>

                        <form onSubmit={handlePayment} className="space-y-6">
                            {/* Amount */}
                            <div>
                                <label className="block text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-2 pl-1">Amount (Rs. ) *</label>
                                <div className="relative">
                                    <input
                                        type="number" required min="0.01" step="0.01" max={invoice.balanceDue}
                                        value={payAmount} onChange={e => setPayAmount(Number(e.target.value))}
                                        className="w-full pl-10 pr-4 py-4 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-2xl font-mono font-black focus:outline-none focus:border-brand-primary placeholder:text-text-tertiary transition-colors"
                                    />
                                    <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-tertiary" />
                                </div>
                                <div className="flex justify-end mt-2">
                                    <span className="text-[10px] font-bold tracking-widest text-text-tertiary uppercase bg-surface-highlight px-2 py-1 rounded border border-border-base inline-flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                        Balance: Rs. {fmt(invoice.balanceDue)}
                                    </span>
                                </div>
                            </div>

                            {/* Date */}
                            <div>
                                <label className="block text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-2 pl-1">Payment Date</label>
                                <input
                                    type="date" value={payDate} onChange={e => setPayDate(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary font-bold focus:outline-none focus:border-brand-primary transition-colors"
                                />
                            </div>

                            {/* Mode */}
                            <div>
                                <label className="block text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-2 pl-1">Payment Mode</label>
                                <div className="grid grid-cols-2 gap-3">
                                    {["CASH", "BANK_TRANSFER", "UPI", "CHEQUE"].map(mode => (
                                        <button key={mode} type="button" onClick={() => setPayMode(mode)}
                                            className={`py-3 rounded-xl border-2 text-[10px] font-black uppercase tracking-widest transition-all ${payMode === mode
                                                ? "bg-brand-primary/10 border-brand-primary text-brand-primary shadow-sm"
                                                : "border-border-base bg-surface text-text-secondary hover:border-text-tertiary hover:bg-surface-highlight"}`}>
                                            {mode === "BANK_TRANSFER" ? "Transfer" : mode}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Reference */}
                            <div>
                                <label className="block text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-2 pl-1">Reference / UTR / Cheque #</label>
                                <input type="text" value={payRef} onChange={e => setPayRef(e.target.value)}
                                    placeholder="Optional reference ID"
                                    className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm font-medium focus:outline-none focus:border-brand-primary placeholder:text-text-tertiary transition-colors"
                                />
                            </div>

                            {/* Note */}
                            <div>
                                <label className="block text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-2 pl-1">Internal Note</label>
                                <textarea rows={2} value={payNote} onChange={e => setPayNote(e.target.value)}
                                    placeholder="Optional remarks..."
                                    className="w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm font-medium focus:outline-none focus:border-brand-primary resize-none placeholder:text-text-tertiary custom-scrollbar transition-colors"
                                />
                            </div>

                            <div className="flex gap-4 pt-4 border-t border-border-base">
                                <button type="button" onClick={() => setShowModal(false)}
                                    className="flex-1 py-3.5 rounded-xl border-2 border-border-base text-text-secondary text-xs uppercase tracking-widest font-black hover:bg-surface-highlight transition-colors">
                                    Cancel
                                </button>
                                <button type="submit" disabled={saving}
                                    className="flex-[2] flex items-center justify-center gap-2 py-3.5 rounded-xl bg-brand-primary text-white text-xs uppercase tracking-widest font-black hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(59,130,246,0.3)]">
                                    {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5 relative -top-[1px]" />}
                                    Save Payment
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function TRow({ label, value, bold, cls = "" }: { label: string; value: string; bold?: boolean; cls?: string }) {
    return (
        <div className="flex items-center justify-between">
            <span className={`text-sm tracking-wide ${bold ? "text-text-primary font-black" : "text-text-secondary font-bold"}`}>{label}</span>
            <span className={`font-mono text-sm tracking-tight ${bold ? "text-text-primary font-black" : "text-text-primary font-bold"} ${cls}`}>{value}</span>
        </div>
    );
}
