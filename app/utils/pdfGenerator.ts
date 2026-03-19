import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Transaction } from '@/app/lib/api';

interface ReportTotals {
    totalIn: number;
    totalOut: number;
    net: number;
}

interface ReportFilters {
    startDate?: string;
    endDate?: string;
    category?: string;
    party?: string;
}

export const generateReportPDF = (
    transactions: Transaction[],
    totals: ReportTotals,
    filters: ReportFilters
) => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;

    // --- Header with Logo ---
    // Add logo (you'll need to convert the image to base64 or load it)
    // For now, we'll add it as text, but you can add the actual image later
    doc.setFontSize(18);
    doc.setTextColor(41, 128, 185); // Brand Blue
    doc.text("HORIZON", 14, 20);
    doc.setFontSize(12);
    doc.text("Cashflow Manager", 14, 27);

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth - 14, 20, { align: 'right' });

    doc.setLineWidth(0.5);
    doc.setDrawColor(200);
    doc.line(14, 32, pageWidth - 14, 32);

    // --- Title & Filters ---
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("Transaction Report", 14, 42);

    doc.setFontSize(10);
    doc.setTextColor(100);
    let filterText = `Period: ${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}`;
    if (filters.category) filterText += ` | Category: ${filters.category}`;
    if (filters.party) filterText += ` | Party: ${filters.party}`;
    doc.text(filterText, 14, 49);

    // --- Summary Box ---
    const startY = 57;
    doc.setFillColor(248, 250, 252); // Slate-50
    doc.setDrawColor(226, 232, 240); // Slate-200
    doc.rect(14, startY, pageWidth - 28, 25, 'FD');

    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text("TOTAL INCOME", 20, startY + 8);
    doc.text("TOTAL EXPENSE", 80, startY + 8);
    doc.text("NET CASHFLOW", 140, startY + 8);

    doc.setFontSize(12);
    doc.setTextColor(0); // Black
    const fmt = (val: number) => {
        const parts = val.toFixed(2).split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return parts.join(".");
    };

    doc.text(`Rs. ${fmt(totals.totalIn)}`, 20, startY + 18);
    doc.text(`Rs. ${fmt(totals.totalOut)}`, 80, startY + 18);

    // Conditional Color for Net
    if (totals.net >= 0) doc.setTextColor(22, 163, 74); // Green
    else doc.setTextColor(220, 38, 38); // Red
    doc.text(`Rs. ${fmt(totals.net)}`, 140, startY + 18);

    // --- Table ---
    // Mapping data
    const tableBody = transactions.map(t => [
        new Date(t.date).toLocaleDateString(),
        t.person?.name || '-',
        t.category?.name || '-',
        t.note || '',
        t.txType.name,
        fmt(t.amount)
    ]);

    autoTable(doc, {
        head: [['Date', 'Party', 'Category', 'Note', 'Type', 'Amount']],
        body: tableBody,
        startY: startY + 35,
        theme: 'grid',
        headStyles: { fillColor: [51, 65, 85] }, // Slate-700
        styles: { fontSize: 9 },
        columnStyles: {
            5: { halign: 'right', fontStyle: 'bold' } // Amount column
        }
    });

    // --- Footer ---
    const pageCount = doc.internal.pages.length - 1;
    doc.setFontSize(8);
    doc.setTextColor(150);
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.text(`Page ${i} of ${pageCount}`, pageWidth / 2, doc.internal.pageSize.height - 10, { align: 'center' });
    }

    // Save
    doc.save(`Cashflow_Report_${new Date().toISOString().split('T')[0]}.pdf`);
};
