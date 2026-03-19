"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/hooks/useSafeRouter";;
import {
    ArrowLeft, CheckCircle2, Clock, XCircle, Send,
    RefreshCw, FileText, Edit2, Loader2, Download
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

interface QuoteItem {
    id: number;
    description: string;
    sku?: string;
    hsnCode?: string;
    quantity: number;
    unit?: string;
    rate: number;
    discountPercent: number;
    discountAmount: number;
    taxableAmount: number;
    gstRate: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalAmount: number;
}

interface Quote {
    id: number;
    quoteNumber: string;
    date: string;
    validUntil?: string;
    placeOfSupply?: string;
    subtotal: number;
    totalTax: number;
    grandTotal: number;
    status: string;
    convertedToInvoiceId?: number;
    notes?: string;
    terms?: string;
    client?: {
        id: number;
        companyName?: string;
        gstin?: string;
        email?: string;
        phone?: string;
        address?: string;
        city?: string;
        state?: string;
        person?: { name: string };
    };
    items: QuoteItem[];
}

const STATUS_META: Record<string, { label: string; cls: string; icon: any }> = {
    DRAFT: { label: "Draft", cls: "bg-gray-600/30 text-gray-400 border border-gray-600/30", icon: Clock },
    SENT: { label: "Sent", cls: "bg-blue-500/20 text-blue-400 border border-blue-500/30", icon: Send },
    ACCEPTED: { label: "Accepted", cls: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30", icon: CheckCircle2 },
    REJECTED: { label: "Rejected", cls: "bg-red-500/20 text-red-400 border border-red-500/30", icon: XCircle },
    CONVERTED: { label: "Converted", cls: "bg-purple-500/20 text-purple-400 border border-purple-500/30", icon: RefreshCw },
};

const NEXT_STATUS: Record<string, string[]> = {
    DRAFT: ["SENT", "ACCEPTED", "REJECTED"],
    SENT: ["ACCEPTED", "REJECTED"],
    ACCEPTED: [],
    REJECTED: [],
    CONVERTED: [],
};

const fmt2 = (n: number) => {
    // Safe numeric formatting for jsPDF (avoids Unicode glitches from toLocaleString)
    const parts = Number(n).toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
};
const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const clientName = (q: Quote) => q.client?.companyName || q.client?.person?.name || "—";

// ─── Amount in Words ───────────────────────────────────────────────────────────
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

// ─── Quote PDF Generation ───────────────────────────────────────────────────────
async function generateQuotePDF(quote: Quote) {
    const logoB64 = await getLogoBase64();
    let biz: any = {};
    try { const r = await fetch(`${API}/business-profile`); if (r.ok) biz = await r.json(); } catch { }

    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const name = clientName(quote);
    const isInterState = quote.placeOfSupply && quote.placeOfSupply !== (biz.state || "Maharashtra");

    // ── Print-safe palette (works in B&W and colour) ─────────────────────────────
    const navy: [number, number, number] = [25, 50, 100];   // prints dark gray in B&W
    const dark: [number, number, number] = [20, 20, 20];
    const mid: [number, number, number] = [80, 80, 80];
    const light: [number, number, number] = [242, 242, 242]; // prints light gray in B&W
    const bdr: [number, number, number] = [160, 160, 160];

    // ── HEADER: light gray band, logo left, QUOTATION right ─────────────────────
    doc.setFillColor(...light);
    doc.rect(0, 0, W, 2, "F"); // top micro-bar
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 2, W, 54, "F");
    doc.setFillColor(...light);
    doc.rect(0, 56, W, 0.8, "F"); // separator

    // Logo
    if (logoB64) try { doc.addImage(logoB64, "PNG", 10, 6, 26, 26); } catch { }

    // Company info (right of logo)
    doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(...dark);
    doc.text((biz.businessName || "HORIZON I.T. SOLUTIONS").toUpperCase(), 40, 15);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...mid);
    let hLy = 21;
    const bizAddr = [biz.address, biz.city, biz.state].filter(Boolean).join(", ");
    if (bizAddr) { const al = doc.splitTextToSize(bizAddr, 90); doc.text(al, 40, hLy); hLy += al.length * 3.8; }
    const contact = [biz.phone ? `+91${biz.phone}` : null, biz.email].filter(Boolean).join("  |  ");
    if (contact) { doc.text(contact, 40, hLy); hLy += 3.8; }
    if (biz.gstin) { doc.setFont("helvetica", "bold"); doc.setTextColor(...dark); doc.text(`GSTIN: ${biz.gstin}`, 40, hLy); }

    // QUOTATION (top-right, large)
    doc.setFontSize(24); doc.setFont("helvetica", "bold"); doc.setTextColor(...navy);
    doc.text("QUOTATION", W - 13, 18, { align: "right" });

    // Underline below QUOTATION
    doc.setDrawColor(...navy); doc.setLineWidth(0.8);
    doc.line(W - 68, 20, W - 13, 20);
    doc.setLineWidth(0.2);

    // Quote number
    doc.setFontSize(9); doc.setFont("helvetica", "bold"); doc.setTextColor(...dark);
    doc.text(quote.quoteNumber, W - 13, 27, { align: "right" });

    // Meta: date, valid, supply (right column)
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...mid);
    let hRy = 33;
    const metaRows: [string, string][] = [
        ["Issue Date", fmtDate(quote.date)],
        ...(quote.validUntil ? [["Valid Until", fmtDate(quote.validUntil)] as [string, string]] : []),
        ["Place of Supply", quote.placeOfSupply || "Maharashtra"],
        ["Tax Type", isInterState ? "Inter-state (IGST)" : "Intra-state (CGST+SGST)"],
    ];
    metaRows.forEach(([lbl, val]) => {
        doc.setTextColor(...mid); doc.text(`${lbl}:`, W - 68, hRy);
        doc.setTextColor(...dark); doc.setFont("helvetica", "bold");
        doc.text(val, W - 13, hRy, { align: "right" });
        doc.setFont("helvetica", "normal"); hRy += 4.5;
    });

    // ── CLIENT SECTION ───────────────────────────────────────────────────────────
    let y = 62;
    doc.setFillColor(...light); doc.setDrawColor(...bdr);
    // Will be drawn after we know height; just set y tracking

    doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(...mid);
    doc.text("QUOTE TO", 14, y);
    y += 4.5;

    doc.setFontSize(10); doc.setFont("helvetica", "bold"); doc.setTextColor(...dark);
    doc.text(name.toUpperCase(), 14, y);
    y += 4.5;

    doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(...mid);
    if (quote.client?.address) {
        const al = doc.splitTextToSize(quote.client.address, 130);
        doc.text(al, 14, y); y += al.length * 4;
    }
    const cityState = [quote.client?.city, quote.client?.state].filter(Boolean).join(", ");
    if (cityState) { doc.text(cityState, 14, y); y += 4; }
    if (quote.client?.gstin) {
        doc.setFont("helvetica", "bold"); doc.setTextColor(...dark);
        doc.text(`GSTIN: ${quote.client.gstin}`, 14, y);
        doc.setFont("helvetica", "normal"); doc.setTextColor(...mid); y += 4;
    }
    if (quote.client?.phone) { doc.text(`Ph: ${quote.client.phone}`, 14, y); y += 4; }
    if (quote.client?.email) { doc.text(quote.client.email, 14, y); y += 4; }
    y += 4;

    // Solid divider before table
    doc.setDrawColor(...dark); doc.setLineWidth(0.5);
    doc.line(14, y - 2, W - 14, y - 2);
    doc.setLineWidth(0.2);

    // ── ITEMS TABLE ──────────────────────────────────────────────────────────────
    const colCount = isInterState ? 9 : 10;
    const cgstH = isInterState ? "IGST\n(INR)" : "CGST\n(INR)";
    const sgstH = "SGST\n(INR)";

    const itemRows = (quote.items || []).map((item, i) => {
        const gHalf = item.gstRate / 2;
        const row: any[] = [
            { content: String(i + 1), styles: { halign: "center", fontStyle: "bold" } },
            { content: item.description, styles: { fontStyle: "bold" } },
            { content: item.hsnCode || "—", styles: { halign: "center" } },
            { content: `${item.quantity}\n${item.unit || "NOS"}`, styles: { halign: "center" } },
            { content: fmt2(item.rate), styles: { halign: "right" } },
            { content: item.discountPercent > 0 ? `${fmt2(item.discountAmount)}\n${item.discountPercent}%` : "—", styles: { halign: "right" } },
            { content: fmt2(item.taxableAmount), styles: { halign: "right" } },
            isInterState
                ? { content: `${fmt2(item.igstAmount)}\n${item.gstRate}%`, styles: { halign: "right" } }
                : { content: `${fmt2(item.cgstAmount)}\n${gHalf}%`, styles: { halign: "right" } },
        ];
        if (!isInterState) row.push({ content: `${fmt2(item.sgstAmount)}\n${gHalf}%`, styles: { halign: "right" } });
        row.push({ content: fmt2(item.totalAmount), styles: { halign: "right", fontStyle: "bold" } });
        return row;
    });

    const totalItems = quote.items?.length || 0;
    const totalCgst = (quote.items || []).reduce((s, i) => s + Number(i.cgstAmount), 0);
    const totalSgst = (quote.items || []).reduce((s, i) => s + Number(i.sgstAmount), 0);
    const totalIgst = (quote.items || []).reduce((s, i) => s + Number(i.igstAmount), 0);
    const gLabel = quote.items?.[0] ? `@${quote.items[0].gstRate}%` : "";

    const footRow: any[] = [
        { content: `${totalItems} NOS`, colSpan: 3, styles: { halign: "right", fontStyle: "bold" } },
        { content: "" },
        { content: `Total ${gLabel}`, colSpan: 2, styles: { halign: "right", fontStyle: "bold" } },
        { content: fmt2(Number(quote.subtotal)), styles: { halign: "right", fontStyle: "bold" } },
        isInterState
            ? { content: fmt2(totalIgst), styles: { halign: "right", fontStyle: "bold" } }
            : { content: fmt2(totalCgst), styles: { halign: "right", fontStyle: "bold" } },
    ];
    if (!isInterState) footRow.push({ content: fmt2(totalSgst), styles: { halign: "right", fontStyle: "bold" } });
    footRow.push({ content: fmt2(Number(quote.grandTotal)), styles: { halign: "right", fontStyle: "bold" } });

    const headCols = ["S.No", "Item Description", "HSN/SAC", "Qty\n(GoM)", "Price\n(INR)", "Discount\n(INR)", "Taxable\nValue", cgstH];
    if (!isInterState) headCols.push(sgstH);
    headCols.push("Amount\n(INR)");

    autoTable(doc, {
        startY: y,
        head: [headCols],
        body: itemRows,
        foot: [footRow],
        theme: "grid",
        headStyles: {
            fillColor: light, textColor: dark,
            fontSize: 6.8, fontStyle: "bold", halign: "center", valign: "middle",
            minCellHeight: 9, lineColor: bdr, lineWidth: 0.3,
        },
        footStyles: {
            fillColor: light, textColor: dark,
            fontStyle: "bold", fontSize: 7.5, lineColor: bdr, lineWidth: 0.3,
        },
        styles: { fontSize: 7.5, cellPadding: 2.5, valign: "middle", lineColor: bdr, lineWidth: 0.25, textColor: dark },
        alternateRowStyles: { fillColor: [250, 250, 250] },
        columnStyles: {
            0: { cellWidth: 9, halign: "center" },
            1: { cellWidth: colCount === 10 ? 37 : 41 },
            2: { cellWidth: 15, halign: "center" },
            3: { cellWidth: 13, halign: "center" },
            4: { cellWidth: 17, halign: "right" },
            5: { cellWidth: 17, halign: "right" },
            6: { cellWidth: 19, halign: "right" },
            7: { cellWidth: 17, halign: "right" },
            ...(colCount === 10
                ? { 8: { cellWidth: 17, halign: "right" }, 9: { halign: "right", fontStyle: "bold" } }
                : { 8: { halign: "right", fontStyle: "bold" } }),
        },
    });

    const afterTable = (doc as any).lastAutoTable.finalY + 6;

    // ── BANK DETAILS (left) ──────────────────────────────────────────────────────
    let bankY = afterTable;
    if (biz.bankName || biz.accountNumber) {
        doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(...mid);
        doc.text("BANK DETAILS", 14, bankY); bankY += 5;
        const brow = (lbl: string, val: string) => {
            doc.setFontSize(7.5); doc.setFont("helvetica", "bold"); doc.setTextColor(...mid);
            doc.text(lbl, 14, bankY);
            doc.setFont("helvetica", "normal"); doc.setTextColor(...dark);
            doc.text(val, 44, bankY); bankY += 4.5;
        };
        if (biz.bankName) brow("Bank Name:", biz.bankName);
        if (biz.accountNumber) brow("Account No:", biz.accountNumber);
        if (biz.ifsc) brow("IFSC Code:", biz.ifsc);
    }

    // ── TOTALS (right, bordered box) ─────────────────────────────────────────────
    const roundedTotal = Math.round(Number(quote.grandTotal));
    const roundOff = roundedTotal - Number(quote.grandTotal);
    const boxX = W - 82, boxW = 68;
    const extraRows = Math.abs(roundOff) >= 0.005 ? 1 : 0;
    const boxH = (2 + extraRows) * 6.5 + 13;
    doc.setFillColor(255, 255, 255); doc.setDrawColor(...bdr);
    doc.rect(boxX, afterTable - 1, boxW, boxH, "FD");

    let totY = afterTable + 4;
    const trow = (lbl: string, val: string, bold = false) => {
        if (bold) {
            doc.setFillColor(...light);
            doc.rect(boxX, totY - 5, boxW, 9, "F");
            doc.setDrawColor(...bdr); doc.rect(boxX, totY - 5, boxW, 9, "D");
            doc.setTextColor(...dark); doc.setFontSize(9); doc.setFont("helvetica", "bold");
        } else {
            doc.setTextColor(...mid); doc.setFontSize(7.8); doc.setFont("helvetica", "normal");
        }
        doc.text(lbl, boxX + 4, totY);
        doc.text(val, boxX + boxW - 4, totY, { align: "right" });
        totY += bold ? 9 : 6.5;
    };
    trow("Total Taxable Value", `INR ${fmt2(Number(quote.subtotal))}`);
    if (Math.abs(roundOff) >= 0.005) trow("Rounded Off", `${roundOff < 0 ? "(-)" : ""}INR ${fmt2(Math.abs(roundOff))}`);
    trow("GRAND TOTAL", `INR ${fmt2(roundedTotal)}`, true);

    // ── AMOUNT IN WORDS ──────────────────────────────────────────────────────────
    const wordsY = Math.max(bankY, afterTable + boxH + 2) + 3;
    doc.setFillColor(...light); doc.setDrawColor(...bdr);
    doc.rect(14, wordsY - 4, W - 28, 11, "FD");
    doc.setFontSize(7.5); doc.setFont("helvetica", "bold"); doc.setTextColor(...mid);
    doc.text("Amount in Words:", 18, wordsY + 2);
    doc.setFont("helvetica", "normal"); doc.setTextColor(...dark);
    const words = doc.splitTextToSize(`Rs. ${amountInWords(roundedTotal)}`, W - 90);
    doc.text(words, 60, wordsY + 2);

    let finalY = wordsY + Math.max(words.length * 4.5, 13);

    // ── TERMS & SIGNATURE ────────────────────────────────────────────────────────
    doc.setDrawColor(...bdr); doc.setLineWidth(0.4);
    doc.line(14, finalY, W - 14, finalY);
    doc.setLineWidth(0.2);
    finalY += 5;

    if (quote.terms || quote.notes) {
        doc.setFontSize(6.5); doc.setFont("helvetica", "bold"); doc.setTextColor(...dark);
        doc.text("TERMS & CONDITIONS", 14, finalY); finalY += 5;
        doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(...mid);
        const tl = doc.splitTextToSize([quote.terms, quote.notes].filter(Boolean).join("\n"), W - 90);
        doc.text(tl, 14, finalY);
    }

    // Signature box
    const sigX = W - 62;
    const sigY = Math.max(finalY + 10, afterTable + boxH + 20);
    doc.setDrawColor(...bdr); doc.setFillColor(255, 255, 255);
    doc.rect(sigX, sigY, 48, 26, "FD");
    doc.setFontSize(7.5); doc.setFont("helvetica", "bold"); doc.setTextColor(...dark);
    doc.text((biz.businessName || "HORIZON").toUpperCase(), sigX + 24, sigY + 7, { align: "center" });
    doc.setDrawColor(...bdr); doc.line(sigX + 4, sigY + 20, sigX + 44, sigY + 20);
    doc.setFontSize(6.5); doc.setFont("helvetica", "normal"); doc.setTextColor(...mid);
    doc.text("Authorised Signatory", sigX + 24, sigY + 24, { align: "center" });

    // ── FOOTER ───────────────────────────────────────────────────────────────────
    doc.setFillColor(...light); doc.rect(0, H - 12, W, 12, "F");
    doc.setDrawColor(...bdr); doc.setLineWidth(0.4);
    doc.line(0, H - 12, W, H - 12);
    doc.setLineWidth(0.2);
    doc.setTextColor(...mid); doc.setFontSize(6.8); doc.setFont("helvetica", "normal");
    doc.text("This is a computer-generated quotation.", W / 2, H - 5, { align: "center" });
    doc.setTextColor(...dark); doc.setFont("helvetica", "bold");
    doc.text(quote.quoteNumber, 14, H - 5);
    doc.text("Page 1 of 1", W - 14, H - 5, { align: "right" });

    doc.save(`Quotation_.pdf`);
    toast.success("Quote PDF Downloaded Successfully");
}

export default function QuoteDetailView({ id }: { id: string }) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const [quote, setQuote] = useState<Quote | null>(null);
    const [loading, setLoading] = useState(true);
    const [converting, setConverting] = useState(false);
    const [updatingStatus, setUpdatingStatus] = useState(false);
    const [showConvert, setShowConvert] = useState(searchParams.get("convert") === "1");
    const [convDate, setConvDate] = useState(new Date().toISOString().split("T")[0]);
    const [convDueDate, setConvDueDate] = useState("");

    useEffect(() => { load(); }, [id]);

    async function load() {
        try {
            setLoading(true);
            const res = await fetch(`${API}/quotes/${id}`);
            if (!res.ok) throw new Error("Not found");
            const data = await res.json();
            setQuote(data);
        } catch (e) { console.error(e); }
        finally { setLoading(false); }
    }

    async function updateStatus(newStatus: string) {
        if (!quote) return;
        setUpdatingStatus(true);
        try {
            await fetch(`${API}/quotes/${quote.id}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: newStatus }),
            });
            await load();
        } finally { setUpdatingStatus(false); }
    }

    async function convertToInvoice() {
        if (!quote) return;
        setConverting(true);
        try {
            const res = await fetch(`${API}/quotes/${quote.id}/convert`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ date: convDate, dueDate: convDueDate || undefined }),
            });
            if (!res.ok) { const e = await res.json(); throw new Error(e.error || "Failed"); }
            const { invoice } = await res.json();
            router.push(`/invoices/${invoice.id}`);
        } catch (err: any) { toast.error(err.message); setConverting(false); }
    }

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-8 h-8 border-4 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
        </div>
    );
    if (!quote) return (
        <div className="text-center py-16 text-text-tertiary">Quote not found. <button onClick={() => router.push("/quotes")} className="text-violet-500 font-medium hover:underline">Go back</button></div>
    );

    const meta = STATUS_META[quote.status] || STATUS_META.DRAFT;
    const StatusIcon = meta.icon;
    const nextStatuses = NEXT_STATUS[quote.status] || [];
    const isInterState = quote.placeOfSupply && quote.placeOfSupply !== "Maharashtra";
    const isExpired = quote.validUntil && new Date(quote.validUntil) < new Date() && quote.status !== "CONVERTED" && quote.status !== "ACCEPTED";

    // GST breakdown grouped by rate
    const gstBreakdown = quote.items.reduce((acc, item) => {
        const r = item.gstRate;
        if (!acc[r]) acc[r] = { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
        acc[r].taxable += Number(item.taxableAmount);
        acc[r].cgst += Number(item.cgstAmount);
        acc[r].sgst += Number(item.sgstAmount);
        acc[r].igst += Number(item.igstAmount);
        return acc;
    }, {} as Record<number, any>);

    return (
        <div className="space-y-6 pb-12">

            {/* ── Header */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-4">
                    <button onClick={() => router.push("/quotes")}
                        className="p-2.5 rounded-xl bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary hover:text-text-primary transition-colors">
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-2xl font-black text-text-primary tracking-tight font-mono">{quote.quoteNumber}</h1>
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${meta.cls}`}>
                                <StatusIcon className="w-3.5 h-3.5" />
                                {meta.label}
                            </span>
                            {isExpired && <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-500 border border-red-500/30 font-black uppercase tracking-widest">EXPIRED</span>}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-text-tertiary font-medium">
                            <span>{fmtDate(quote.date)}</span>
                            {quote.validUntil && <span>Valid until {fmtDate(quote.validUntil)}</span>}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {/* Status transitions */}
                    {nextStatuses.map(s => (
                        <button key={s} disabled={updatingStatus} onClick={() => updateStatus(s)}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition disabled:opacity-50 border hover:opacity-80 ${STATUS_META[s]?.cls}`}>
                            {updatingStatus && <Loader2 className="w-3 h-3 animate-spin" />}
                            Mark as {STATUS_META[s]?.label}
                        </button>
                    ))}

                    {/* Download PDF */}
                    <button onClick={() => generateQuotePDF(quote)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition border border-border-base bg-surface text-text-primary hover:bg-surface-highlight">
                        <Download className="w-3.5 h-3.5" /> Download PDF
                    </button>

                    {/* Convert to invoice */}
                    {quote.status === "ACCEPTED" && !quote.convertedToInvoiceId && (
                        <button onClick={() => setShowConvert(true)}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-black uppercase tracking-widest hover:bg-violet-700 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)]">
                            <RefreshCw className="w-4 h-4" /> Convert to Invoice
                        </button>
                    )}

                    {/* View invoice if converted */}
                    {quote.convertedToInvoiceId && (
                        <button onClick={() => router.push(`/invoices/${quote.convertedToInvoiceId}`)}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-surface border border-border-base text-text-primary text-sm font-bold hover:bg-surface-hover transition-colors">
                            <FileText className="w-4 h-4" /> View Invoice
                        </button>
                    )}
                </div>
            </div>

            {/* ── Convert Modal */}
            {showConvert && quote.status === "ACCEPTED" && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setShowConvert(false)}>
                    <div className="bg-surface rounded-2xl border border-border-base p-6 w-full max-w-md space-y-5 animate-in zoom-in-95 duration-200 shadow-2xl" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-10 h-10 rounded-full bg-violet-500/20 flex items-center justify-center">
                                <RefreshCw className="w-5 h-5 text-violet-500" />
                            </div>
                            <h2 className="text-xl font-black text-text-primary tracking-tight">Convert to Invoice</h2>
                        </div>
                        <p className="text-sm text-text-secondary">
                            This will create a new invoice from <span className="text-text-primary font-bold">{quote.quoteNumber}</span> for {clientName(quote)}.
                        </p>
                        <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-4 text-sm text-violet-500">
                            Grand Total: <span className="font-bold font-mono text-lg">Rs. {Number(quote.grandTotal).toLocaleString("en-IN")}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Invoice Date</label>
                                <input type="date" value={convDate} onChange={e => setConvDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors" />
                            </div>
                            <div>
                                <label className="block text-[10px] font-bold text-text-tertiary uppercase tracking-widest mb-1.5 ml-1">Due Date</label>
                                <input type="date" value={convDueDate} onChange={e => setConvDueDate(e.target.value)}
                                    className="w-full px-4 py-2.5 rounded-xl border border-border-base bg-surface text-text-primary text-sm focus:outline-none focus:border-violet-500 transition-colors" />
                            </div>
                        </div>
                        <div className="flex gap-3 pt-4">
                            <button onClick={() => setShowConvert(false)}
                                className="flex-1 py-3 rounded-xl border border-border-base text-text-secondary text-sm font-bold hover:bg-surface-hover transition-colors">Cancel</button>
                            <button onClick={convertToInvoice} disabled={converting}
                                className="flex-[2] flex items-center justify-center gap-2 py-3 rounded-xl bg-violet-600 text-white text-xs uppercase tracking-widest font-black hover:bg-violet-700 disabled:opacity-50 transition-colors shadow-[0_8px_20px_rgba(124,58,237,0.3)]">
                                {converting ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
                                Create Invoice
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Client + Quote Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Client</p>
                    <p className="text-text-primary font-black text-lg">{clientName(quote)}</p>
                    {quote.client?.gstin && <p className="text-xs text-text-secondary font-mono mt-1 font-medium">GSTIN: {quote.client.gstin}</p>}
                    {quote.client?.email && <p className="text-xs text-text-secondary mt-1">{quote.client.email}</p>}
                    {quote.client?.phone && <p className="text-xs text-text-secondary">{quote.client.phone}</p>}
                    {(quote.client?.address || quote.client?.city) && (
                        <p className="text-xs text-text-tertiary mt-2 font-medium">
                            {[quote.client?.address, quote.client?.city, quote.client?.state].filter(Boolean).join(", ")}
                        </p>
                    )}
                </div>
                <div className="bg-surface rounded-2xl border border-border-base p-6">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Quote Details</p>
                    <div className="space-y-3 text-sm font-medium">
                        <div className="flex justify-between"><span className="text-text-secondary">Quote No</span><span className="text-text-primary font-mono font-bold tracking-tight">{quote.quoteNumber}</span></div>
                        <div className="flex justify-between"><span className="text-text-secondary">Date</span><span className="text-text-primary">{fmtDate(quote.date)}</span></div>
                        {quote.validUntil && <div className="flex justify-between"><span className="text-text-secondary">Valid Until</span><span className={isExpired ? "text-red-500 font-bold" : "text-text-primary"}>{fmtDate(quote.validUntil)}</span></div>}
                        {quote.placeOfSupply && <div className="flex justify-between"><span className="text-text-secondary">Place of Supply</span><span className="text-text-primary">{quote.placeOfSupply}</span></div>}
                    </div>
                </div>
            </div>

            {/* ── Items Table */}
            <div className="bg-surface rounded-2xl border border-border-base overflow-hidden shadow-sm">
                <div className="p-5 border-b border-border-base bg-surface-highlight flex items-center justify-between">
                    <h2 className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Line Items</h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-surface-highlight text-[10px] font-black tracking-widest text-text-tertiary uppercase border-b border-border-base">
                                <th className="text-left px-5 py-4">#</th>
                                <th className="text-left px-5 py-4 min-w-[200px]">Description</th>
                                <th className="text-left px-5 py-4">HSN</th>
                                <th className="text-right px-5 py-4">Qty</th>
                                <th className="text-left px-5 py-4">Unit</th>
                                <th className="text-right px-5 py-4">Rate</th>
                                <th className="text-right px-5 py-4">Disc%</th>
                                <th className="text-right px-5 py-4">Taxable</th>
                                <th className="text-center px-5 py-4">GST%</th>
                                {isInterState ? <th className="text-right px-5 py-4">IGST</th>
                                    : <><th className="text-right px-5 py-4">CGST</th><th className="text-right px-5 py-4">SGST</th></>}
                                <th className="text-right px-5 py-4">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {quote.items.map((item, i) => (
                                <tr key={item.id} className="border-b border-border-base last:border-0 hover:bg-surface-hover transition-colors">
                                    <td className="px-5 py-4 text-text-tertiary font-bold text-xs">{i + 1}</td>
                                    <td className="px-5 py-4">
                                        <div className="text-text-primary font-bold">{item.description}</div>
                                        {item.sku && <div className="text-xs text-text-tertiary font-medium font-mono tracking-tight mt-0.5">{item.sku}</div>}
                                    </td>
                                    <td className="px-5 py-4 text-text-secondary font-mono text-xs">{item.hsnCode || "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-primary font-mono">{item.quantity}</td>
                                    <td className="px-5 py-4 text-text-secondary text-xs font-medium uppercase">{item.unit || "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-secondary font-mono">Rs. {fmt2(item.rate)}</td>
                                    <td className="px-5 py-4 text-right text-text-secondary font-mono">{item.discountPercent > 0 ? `${item.discountPercent}%` : "—"}</td>
                                    <td className="px-5 py-4 text-right text-text-secondary font-mono font-medium">Rs. {fmt2(item.taxableAmount)}</td>
                                    <td className="px-5 py-4 text-center text-xs text-text-tertiary font-mono">{item.gstRate}%</td>
                                    {isInterState
                                        ? <td className="px-5 py-4 text-right text-violet-500 font-mono text-xs font-bold">Rs. {fmt2(item.igstAmount)}</td>
                                        : (<><td className="px-5 py-4 text-right text-violet-500 font-mono text-xs font-bold">Rs. {fmt2(item.cgstAmount)}</td>
                                            <td className="px-5 py-4 text-right text-violet-500 font-mono text-xs font-bold">Rs. {fmt2(item.sgstAmount)}</td></>)
                                    }
                                    <td className="px-5 py-4 text-right text-text-primary font-mono font-black tracking-tight">Rs. {fmt2(item.totalAmount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Tax Breakdown + Grand Total */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* GST Breakdown */}
                {Object.keys(gstBreakdown).length > 0 && (
                    <div className="bg-surface rounded-2xl border border-border-base p-6">
                        <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2 mb-4"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>GST Breakdown</p>
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-[10px] font-black text-text-tertiary uppercase tracking-widest border-b border-border-base">
                                    <th className="text-left pb-3">Rate</th>
                                    <th className="text-right pb-3">Taxable</th>
                                    {isInterState ? <th className="text-right pb-3">IGST</th>
                                        : <><th className="text-right pb-3">CGST</th><th className="text-right pb-3">SGST</th></>}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border-base">
                                {Object.entries(gstBreakdown).map(([rate, vals]) => (
                                    <tr key={rate}>
                                        <td className="py-3 text-text-secondary font-medium font-mono">{rate}%</td>
                                        <td className="py-3 text-right font-mono text-text-secondary font-medium">Rs. {fmt2(vals.taxable)}</td>
                                        {isInterState ? <td className="py-3 text-right font-mono text-violet-500 font-medium">Rs. {fmt2(vals.igst)}</td>
                                            : (<><td className="py-3 text-right font-mono text-violet-500 font-medium">Rs. {fmt2(vals.cgst)}</td>
                                                <td className="py-3 text-right font-mono text-violet-500 font-medium">Rs. {fmt2(vals.sgst)}</td></>)
                                        }
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Summary */}
                <div className="bg-surface hover:border-violet-500/30 transition-colors rounded-2xl border border-border-base p-6 space-y-4 shadow-sm">
                    <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Summary</p>
                    <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">Subtotal</span><span className="font-mono text-text-primary">Rs. {fmt2(quote.subtotal)}</span></div>
                    <div className="flex justify-between text-sm font-medium"><span className="text-text-secondary">Total Tax</span><span className="font-mono text-violet-500">Rs. {fmt2(quote.totalTax)}</span></div>
                    <div className="border-t border-border-base pt-4 flex justify-between items-center">
                        <span className="text-text-primary font-black uppercase tracking-widest text-xs">Grand Total</span>
                        <span className="font-mono font-black text-3xl tracking-tight text-violet-500">Rs. {Number(quote.grandTotal).toLocaleString("en-IN")}</span>
                    </div>
                </div>
            </div>

            {/* ── Notes + Terms */}
            {(quote.notes || quote.terms) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {quote.notes && (
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Notes</p>
                            <p className="text-sm text-text-secondary font-medium whitespace-pre-line leading-relaxed">{quote.notes}</p>
                        </div>
                    )}
                    {quote.terms && (
                        <div className="bg-surface rounded-2xl border border-border-base p-6">
                            <p className="text-[10px] font-black tracking-widest text-text-tertiary uppercase mb-3 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-violet-500"></span>Terms &amp; Conditions</p>
                            <p className="text-sm text-text-secondary font-medium whitespace-pre-line leading-relaxed">{quote.terms}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
