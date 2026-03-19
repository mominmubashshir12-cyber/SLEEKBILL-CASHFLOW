const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const prisma = require('../db');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Use a writable directory for uploads — __dirname is read-only inside PKG snapshots
const uploadDir = process.pkg
    ? path.join(os.tmpdir(), 'horizon-cashflow-uploads')
    : path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({ dest: uploadDir, limits: { fileSize: 50 * 1024 * 1024 } });

// ============================================
// POST /api/import/sleekbill
// ============================================
router.post('/sleekbill', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const workbook = XLSX.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

        if (rows.length < 2) {
            fs.unlinkSync(req.file.path);
            return res.status(400).json({ error: 'File is empty' });
        }

        const firstRow = rows[0];
        const firstCell = String(firstRow[0] || '').trim();
        const sheetLower = sheetName.toLowerCase();
        const colCount = firstRow.length;

        // Build header signature for better detection
        const headers = firstRow.map(h => String(h || '').trim().toLowerCase());
        const hasInvoiceNumber = headers.some(h => h.includes('invoice num') || h.includes('invoice no') || h.includes('invoice#'));
        const hasBillNumber = headers.some(h => h.includes('bill num') || h.includes('bill no') || h.includes('bill#'));
        const hasExpenseNumber = headers.some(h => h.includes('expense num') || h.includes('expense no') || h.includes('expense#'));
        const hasPaymentNumber = headers.some(h => h.includes('payment num') || h.includes('payment no') || h.includes('payment#'));
        const hasAmount = headers.includes('amount');
        const hasTotal = headers.includes('total');

        let result, importType;

        console.log(`Import: Sheet="${sheetName}", FirstCell="${firstCell}", Cols=${colCount}, Headers=${headers.slice(0, 5).join('|')}`);

        const firmId = parseInt(req.body.firmId || req.headers['x-firm-id'] || '1');

        // ---- DETECTION ORDER MATTERS! More specific checks first ----

        // 1. Invoices Export: "Client Name" + has "Invoice Number" column + 30+ cols
        if (firstCell === 'Client Name' && hasInvoiceNumber && colCount >= 20) {
            console.log('Detected: INVOICES EXPORT (full invoice data)');
            importType = 'INVOICES';
            result = await parseInvoicesExport(rows, firmId);
        }
        // 2. Bills/Purchase Bills Export: "Vendor Name" + (has bill number OR 20+ cols)
        else if (firstCell === 'Vendor Name' && (hasBillNumber || colCount >= 20)) {
            console.log('Detected: BILLS EXPORT (purchase bills)');
            importType = 'PURCHASE_BILLS';
            result = await parseBillsExport(rows, firmId);
        }
        // 3. Expenses Export: "Vendor Name" + has "Expense Number" column
        else if (firstCell === 'Vendor Name' && hasExpenseNumber) {
            console.log('Detected: EXPENSES EXPORT');
            importType = 'EXPENSES';
            result = await parseExpensesExport(rows, firmId);
        }
        // 4. Payments Export: "Date" + "Payment Number"
        else if (firstCell === 'Date' && hasPaymentNumber) {
            console.log('Detected: PAYMENTS EXPORT');
            importType = 'PAYMENTS';
            result = await parsePaymentsExport(rows, firmId);
        }
        // 5. Items Export: "Product Name" or "Item Name" as first header
        else if (firstCell === 'Product Name' || firstCell === 'Item Name') {
            console.log('Detected: ITEMS EXPORT');
            importType = 'ITEMS';
            result = await parseItemsExport(rows);
        }
        // 6. Vendors Export: "Vendor Name" + NO "Bill Number" (simple vendor list, ~18 cols)
        else if (firstCell === 'Vendor Name' && !hasBillNumber && !hasExpenseNumber) {
            console.log('Detected: VENDORS EXPORT (contact list)');
            importType = 'VENDORS';
            result = await parseVendorsExport(rows);
        }
        // 7. Clients Export: "Client Name" + NO "Invoice Number" (simple client list)
        else if ((firstCell === 'Client Name' || firstCell === 'Customer Name') && !hasInvoiceNumber) {
            console.log('Detected: CLIENTS EXPORT (contact list)');
            importType = 'CLIENTS';
            result = await parseClientsExport(rows);
        }
        // 8. Sales By Product/Service: header on row 5 with "Item Name"
        else if (sheetLower.includes('sales by')) {
            console.log('Detected: SALES BY PRODUCT/SERVICE');
            importType = 'SALES_BY_PRODUCT';
            result = await parseSalesByProductExport(rows);
        }
        // 9. Inventory & Sales Export (Account-grouped)
        else {
            const hasAccounts = rows.some(r => String(r[2] || '').includes('Account:'));
            if (hasAccounts) {
                console.log('Detected: INVENTORY & SALES EXPORT');
                importType = 'INVENTORY_SALES';
                result = await parseSalesExport(rows, firmId);
            } else {
                fs.unlinkSync(req.file.path);
                return res.status(400).json({
                    error: 'Unrecognized file format.',
                    hint: 'Supported: Items, Vendors, Clients, Invoices, Bills, Payments, Expenses, Sales By Product/Service',
                    detected: { firstCell, sheetName, colCount, headers: headers.slice(0, 8) },
                });
            }
        }

        // Save import log
        try {
            await prisma.importLog.create({
                data: {
                    source: 'SLEEKBILL', fileName: req.file.originalname, importType,
                    totalRecords: result.totalRecords || 0, imported: result.imported || 0,
                    skipped: result.skipped || 0,
                    errors: result.errorList ? result.errorList.length : 0,
                    errorLog: result.errorList?.length > 0 ? JSON.stringify(result.errorList.slice(0, 100)) : null,
                    status: 'COMPLETED',
                    firmId,
                }
            });
        } catch (logErr) { console.error('Import log save failed:', logErr.message); }

        if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.json({ success: true, format: importType, summary: result });

    } catch (error) {
        console.error('Import error:', error);
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({ error: 'Import failed: ' + error.message });
    }
});


// ============================================
// PARSER: Invoices Export (Full invoice data with amounts, taxes, status)
// Headers: Client Name(0) | Client GSTIN(1) | Invoice Number(2) | Creator(3) | Phone(4) | Email(5) | City(6) | State(7) | PO#(8) | PO Date(9) | Issue Date(10) | Due Date(11) | Payment Mode(12) | FY(13) | Currency(14) | Amount(15) | Tax(16) | Total(17) | Status(18) | Amount Paid(19) | Balance(20) | Dr/Cr(21) | Date Of Payment(22) | Type(23) | Notes(24) | Payments(25) | Discount(26) | TDS(27) | TCS(28) | CGST(29) | SGST(30) | IGST(31) | Cess(32)
// ============================================
async function parseInvoicesExport(rows, firmId) {
    const errorList = [];
    let created = 0, updated = 0, skipped = 0;
    const dataRows = rows.slice(1).filter(r => String(r[2] || '').trim()); // Must have Invoice Number

    await prisma.$transaction(async (tx) => {
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const clientName = String(row[0] || '').trim();
            const clientGstin = String(row[1] || '').trim() || null;
            const invoiceNumber = String(row[2] || '').trim();
            const issueDate = String(row[10] || '').trim();
            const dueDate = String(row[11] || '').trim();
            const subtotal = parseFloat(row[15]) || 0;
            const taxAmount = parseFloat(row[16]) || 0;
            const totalAmount = parseFloat(row[17]) || 0;
            const statusRaw = String(row[18] || '').trim();
            const amountPaid = parseFloat(row[19]) || 0;
            const balance = parseFloat(row[20]) || 0;
            const discount = parseFloat(row[26]) || 0;
            const cgst = parseFloat(row[29]) || 0;
            const sgst = parseFloat(row[30]) || 0;
            const igst = parseFloat(row[31]) || 0;

            if (!invoiceNumber || invoiceNumber.toLowerCase() === 'total bills') { skipped++; continue; }

            try {
                // Check duplicate
                const existing = await tx.invoice.findFirst({ where: { invoiceNumber } });
                if (existing) { skipped++; continue; }

                // Find or create client
                let client = null;
                if (clientName) {
                    let person = await tx.person.findUnique({ where: { name: clientName } });
                    if (!person) person = await tx.person.create({ data: { name: clientName } });
                    client = await tx.client.findFirst({ where: { personId: person.id } });
                    if (!client) {
                        client = await tx.client.create({
                            data: {
                                personId: person.id, companyName: clientName, gstin: clientGstin,
                                type: 'CUSTOMER', billingType: clientGstin ? 'GST' : 'NON_GST',
                                city: String(row[6] || '').trim() || null,
                                state: String(row[7] || '').trim() || null,
                                phone: String(row[4] || '').trim() || null,
                                email: String(row[5] || '').trim() || null,
                            }
                        });
                    }
                }
                if (!client) { errorList.push(`Row ${i + 2}: No client for invoice ${invoiceNumber}`); skipped++; continue; }

                // Map status
                let status = 'UNPAID';
                if (statusRaw === 'Paid' || statusRaw === 'Closed') status = 'PAID';
                else if (statusRaw === 'Partially Paid') status = 'PARTIALLY_PAID';
                else if (statusRaw === 'Overdue') status = 'OVERDUE';

                await tx.invoice.create({
                    data: {
                        firmId,
                        invoiceNumber,
                        date: parseFlexDate(issueDate),
                        dueDate: dueDate ? parseFlexDate(dueDate) : null,
                        clientId: client.id,
                        subtotal,
                        discountAmount: discount,
                        taxableAmount: subtotal - discount,
                        cgstAmount: cgst, sgstAmount: sgst, igstAmount: igst,
                        totalTax: taxAmount,
                        totalAmount,
                        grandTotal: Math.round(totalAmount),
                        roundOff: Math.round(totalAmount) - totalAmount,
                        status,
                        amountPaid,
                        balanceDue: balance,
                        notes: 'Imported from SleekBill Invoices Export',
                    }
                });
                created++;
            } catch (e) {
                errorList.push(`Row ${i + 2} (${invoiceNumber}): ${e.message}`);
                skipped++;
            }
        }
    }, { timeout: 180000 });

    return { totalRecords: dataRows.length, imported: created, created, updated, skipped, errorList };
}


// ============================================
// PARSER: Bills Export (Purchase Bills with full data)
// Headers: Vendor Name(0) | Vendor GSTIN(1) | Phone(2) | Email(3) | City(4) | State(5) | Bill Number(6) | Issue Date(7) | Due Date(8) | FY(9) | PO#(10) | PO Date(11) | Invoice#(12) | Currency(13) | Amount(14) | Tax(15) | Total(16) | Status(17) | Amount Paid(18) | Date Of Payment(19) | Type(20) | Notes(21) | Payments(22) | Discount(23) | TDS(24) | TCS(25) | CGST(26) | SGST(27) | IGST(28) | Cess(29)
// ============================================
async function parseBillsExport(rows, firmId) {
    const errorList = [];
    let created = 0, updated = 0, skipped = 0;
    const dataRows = rows.slice(1).filter(r => {
        const bn = String(r[6] || '').trim();
        return bn && bn.toLowerCase() !== 'total bills';
    });

    await prisma.$transaction(async (tx) => {
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const vendorName = String(row[0] || '').trim();
            const vendorGstin = String(row[1] || '').trim() || null;
            const billNumber = String(row[6] || '').trim();
            const issueDate = String(row[7] || '').trim();
            const dueDate = String(row[8] || '').trim();
            const subtotal = parseFloat(row[14]) || 0;
            const taxAmount = parseFloat(row[15]) || 0;
            const totalAmount = parseFloat(row[16]) || 0;
            const statusRaw = String(row[17] || '').trim();
            const amountPaid = parseFloat(row[18]) || 0;
            const discount = parseFloat(row[23]) || 0;
            const cgst = parseFloat(row[26]) || 0;
            const sgst = parseFloat(row[27]) || 0;
            const igst = parseFloat(row[28]) || 0;

            if (!billNumber) { skipped++; continue; }

            try {
                const existing = await tx.purchaseBill.findFirst({ where: { billNumber } });
                if (existing) { skipped++; continue; }

                // Find or create vendor client
                let client = null;
                if (vendorName) {
                    let person = await tx.person.findUnique({ where: { name: vendorName } });
                    if (!person) person = await tx.person.create({ data: { name: vendorName } });
                    client = await tx.client.findFirst({ where: { personId: person.id } });
                    if (!client) {
                        client = await tx.client.create({
                            data: {
                                personId: person.id, companyName: vendorName, gstin: vendorGstin,
                                type: 'VENDOR', billingType: vendorGstin ? 'GST' : 'NON_GST',
                                phone: String(row[2] || '').trim() || null,
                                email: String(row[3] || '').trim() || null,
                                city: String(row[4] || '').trim() || null,
                                state: String(row[5] || '').trim() || null,
                            }
                        });
                    } else if (client.type === 'CUSTOMER') {
                        await tx.client.update({ where: { id: client.id }, data: { type: 'BOTH' } });
                    }
                }
                if (!client) { errorList.push(`Row ${i + 2}: No vendor for bill ${billNumber}`); skipped++; continue; }

                let status = 'UNPAID';
                if (statusRaw === 'Closed' || statusRaw === 'Paid') status = 'PAID';
                else if (statusRaw === 'Partially Paid') status = 'PARTIALLY_PAID';

                const balanceDue = Math.max(0, totalAmount - amountPaid);

                await tx.purchaseBill.create({
                    data: {
                        firmId,
                        billNumber,
                        vendorBillNo: billNumber,
                        date: parseFlexDate(issueDate),
                        dueDate: dueDate ? parseFlexDate(dueDate) : null,
                        clientId: client.id,
                        subtotal,
                        discountAmount: discount,
                        taxableAmount: subtotal - discount,
                        cgstAmount: cgst, sgstAmount: sgst, igstAmount: igst,
                        totalTax: taxAmount,
                        totalAmount,
                        grandTotal: Math.round(totalAmount),
                        status,
                        amountPaid,
                        balanceDue,
                        notes: 'Imported from SleekBill Bills Export',
                    }
                });
                created++;
            } catch (e) {
                errorList.push(`Row ${i + 2} (${billNumber}): ${e.message}`);
                skipped++;
            }
        }
    }, { timeout: 180000 });

    return { totalRecords: dataRows.length, imported: created, created, updated, skipped, errorList };
}


// ============================================
// PARSER: Expenses Export
// Headers: Vendor Name(0) | GSTIN(1) | Phone(2) | Email(3) | City(4) | State(5) | Expense Number(6) | Category(7) | Date(8) | FY(9) | Currency(10) | Amount(11) | Tax(12) | Total(13) | Type(14) | CGST(15) | SGST(16) | IGST(17)
// ============================================
async function parseExpensesExport(rows, firmId) {
    const errorList = [];
    let created = 0, skipped = 0;
    const dataRows = rows.slice(1).filter(r => String(r[6] || '').trim());

    await prisma.$transaction(async (tx) => {
        let outType = await tx.txType.findFirst({ where: { direction: 'OUT' } });
        if (!outType) { errorList.push('No OUT transaction type found'); return; }

        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const vendorName = String(row[0] || '').trim();
            const categoryName = String(row[7] || '').trim() || 'Expenses';
            const dateStr = String(row[8] || '').trim();
            const total = parseFloat(row[13]) || parseFloat(row[11]) || 0;

            if (!total || !dateStr) { skipped++; continue; }

            try {
                let person = null;
                if (vendorName) {
                    person = await tx.person.findUnique({ where: { name: vendorName } });
                    if (!person) person = await tx.person.create({ data: { name: vendorName } });
                }

                let category = await tx.category.findFirst({ where: { name: categoryName } });
                if (!category) category = await tx.category.create({ data: { name: categoryName } });

                let user = await tx.user.findFirst();
                let userId = user ? user.id : null;

                await tx.transaction.create({
                    data: {
                        firmId,
                        date: parseFlexDate(dateStr),
                        amount: total,
                        signedAmount: -total,
                        txTypeId: outType.id,
                        personId: person?.id || null,
                        categoryId: category.id,
                        userId: userId,
                        note: `Expense #${String(row[6] || '').trim()} - ${categoryName}`,
                    }
                });
                created++;
            } catch (e) {
                errorList.push(`Row ${i + 2}: ${e.message}`);
                skipped++;
            }
        }
    }, { timeout: 60000 });

    return { totalRecords: dataRows.length, imported: created, created, skipped, errorList };
}


// ============================================
// PARSER: Payments Export
// ============================================
async function parsePaymentsExport(rows, firmId) {
    const errorList = [];
    let created = 0, skipped = 0;
    const dataRows = rows.slice(1);

    await prisma.$transaction(async (tx) => {
        let inType = await tx.txType.findFirst({ where: { direction: 'IN' } });
        let outType = await tx.txType.findFirst({ where: { direction: 'OUT' } });
        let salesCat = await tx.category.findFirst({ where: { name: 'Sales' } });
        if (!salesCat) salesCat = await tx.category.create({ data: { name: 'Sales' } });
        let purchasesCat = await tx.category.findFirst({ where: { name: 'Purchases' } });
        if (!purchasesCat) purchasesCat = await tx.category.create({ data: { name: 'Purchases' } });

        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const dateStr = String(row[0] || '').trim();
            const paymentNumber = String(row[1] || '').trim();
            const type = String(row[2] || '').trim();
            const clientName = String(row[3] || '').trim();
            const vendorName = String(row[5] || '').trim();
            const invoiceNumber = String(row[7] || '').trim();
            const billNumber = String(row[8] || '').trim();
            const method = String(row[9] || '').trim() || 'Cash';
            const amount = parseFloat(row[10]) || 0;

            if (!amount || !dateStr) { skipped++; continue; }

            try {
                // Check duplicate by reference
                const ref = `SB-${paymentNumber}`;
                const existing = await tx.payment.findFirst({ where: { reference: ref } });
                if (existing) { skipped++; continue; }

                const isReceived = type.includes('Received');
                const partyName = isReceived ? clientName : vendorName;
                const date = parseFlexDate(dateStr);

                let person = null;
                if (partyName) {
                    person = await tx.person.findUnique({ where: { name: partyName } });
                    if (!person) person = await tx.person.create({ data: { name: partyName } });
                }

                let client = person ? await tx.client.findFirst({ where: { personId: person.id } }) : null;

                let invoice = invoiceNumber ? await tx.invoice.findFirst({ where: { invoiceNumber } }) : null;
                let purchaseBill = null;
                if (billNumber) {
                    const firstBill = billNumber.split(',')[0].trim();
                    purchaseBill = await tx.purchaseBill.findFirst({ where: { billNumber: firstBill } });
                }

                await tx.payment.create({
                    data: {
                        firmId,
                        date, amount,
                        clientId: client ? client.id : null,
                        invoiceId: invoice ? invoice.id : null,
                        purchaseBillId: purchaseBill ? purchaseBill.id : null,
                        type: isReceived ? 'RECEIVED' : 'MADE',
                        mode: mapPaymentMethod(method),
                        reference: ref,
                        note: `Imported: ${type} #${paymentNumber}`,
                    }
                });

                // Update linked invoice/bill balances
                if (invoice) {
                    const newPaid = (invoice.amountPaid || 0) + amount;
                    await tx.invoice.update({
                        where: { id: invoice.id },
                        data: {
                            amountPaid: newPaid,
                            balanceDue: Math.max(0, (invoice.grandTotal || 0) - newPaid),
                            status: newPaid >= (invoice.grandTotal || 0) ? 'PAID' : 'PARTIALLY_PAID',
                        }
                    });
                }
                if (purchaseBill) {
                    const newPaid = (purchaseBill.amountPaid || 0) + amount;
                    await tx.purchaseBill.update({
                        where: { id: purchaseBill.id },
                        data: {
                            amountPaid: newPaid,
                            balanceDue: Math.max(0, (purchaseBill.grandTotal || 0) - newPaid),
                            status: newPaid >= (purchaseBill.grandTotal || 0) ? 'PAID' : 'PARTIALLY_PAID',
                        }
                    });
                }

                // Create CashFlow Transaction
                const txType = isReceived ? inType : outType;
                if (txType) {
                    let user = await tx.user.findFirst();
                    let userId = user ? user.id : null;

                    await tx.transaction.create({
                        data: {
                            firmId,
                            date, amount,
                            signedAmount: isReceived ? amount : -amount,
                            txTypeId: txType.id,
                            personId: person?.id || null,
                            categoryId: isReceived ? salesCat.id : purchasesCat.id,
                            userId: userId,
                            note: `${type} #${paymentNumber}${invoiceNumber ? ` (Inv: ${invoiceNumber})` : ''}${billNumber ? ` (Bill: ${billNumber})` : ''}`,
                        }
                    });
                }

                created++;
            } catch (e) {
                errorList.push(`Row ${i + 2} (#${paymentNumber}): ${e.message}`);
                skipped++;
            }
        }
    }, { timeout: 180000 });

    return { totalRecords: dataRows.length, imported: created, created, skipped, errorList };
}


// ============================================
// PARSER: Items Export
// ============================================
async function parseItemsExport(rows) {
    const errorList = [];
    let created = 0, updated = 0, skipped = 0;
    const dataRows = rows.slice(1);

    await prisma.$transaction(async (tx) => {
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const name = String(row[0] || '').trim();
            if (!name) { skipped++; continue; }
            try {
                const data = {
                    sellingPrice: parseFloat(row[1]) || 0,
                    unit: String(row[3] || '').trim() || null,
                    currentStock: parseFloat(row[4]) || 0,
                    openingStock: parseFloat(row[4]) || 0,
                    description: String(row[5] || '').trim() || null,
                    purchasePrice: parseFloat(row[7]) || 0,
                    hsnCode: row[9] ? String(row[9]).trim() : null,
                    sku: row[10] ? String(row[10]).trim() : null,
                    gstRate: parseFloat(row[11]) || 0,
                    isActive: true,
                };
                const existing = await tx.product.findFirst({ where: { name } });
                if (existing) {
                    await tx.product.update({ where: { id: existing.id }, data });
                    updated++;
                } else {
                    const product = await tx.product.create({ data: { name, ...data, lowStockAlert: 0 } });
                    if (data.currentStock !== 0) {
                        await tx.stockMovement.create({
                            data: { productId: product.id, type: data.currentStock > 0 ? 'IN' : 'ADJUSTMENT', quantity: data.currentStock, reference: 'SleekBill Import', note: 'Opening stock' }
                        });
                    }
                    created++;
                }
            } catch (e) { errorList.push(`Row ${i + 2} (${name}): ${e.message}`); skipped++; }
        }
    }, { timeout: 180000 });
    return { totalRecords: dataRows.length, imported: created + updated, created, updated, skipped, errorList };
}


// ============================================
// PARSER: Vendors Export (contact list only, ~18 cols, NO Bill Number)
// ============================================
async function parseVendorsExport(rows) {
    const errorList = [];
    let created = 0, updated = 0, skipped = 0;
    const dataRows = rows.slice(1);

    await prisma.$transaction(async (tx) => {
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const vendorName = String(row[0] || '').trim();
            if (!vendorName) { skipped++; continue; }
            try {
                const info = {
                    email: String(row[2] || '').trim() || null, phone: String(row[3] || '').trim() || null,
                    address: String(row[4] || '').trim() || null, pincode: String(row[5] || '').trim() || null,
                    city: String(row[6] || '').trim() || null, state: String(row[7] || '').trim() || null,
                    gstin: String(row[15] || '').trim() || null, pan: String(row[17] || '').trim() || null,
                };
                let person = await tx.person.findUnique({ where: { name: vendorName } });
                if (!person) person = await tx.person.create({ data: { name: vendorName } });
                let client = await tx.client.findFirst({ where: { personId: person.id } });
                if (client) {
                    await tx.client.update({
                        where: { id: client.id }, data: {
                            type: client.type === 'CUSTOMER' ? 'BOTH' : 'VENDOR',
                            gstin: info.gstin || client.gstin, pan: info.pan || client.pan,
                            email: info.email || client.email, phone: info.phone || client.phone,
                            address: info.address || client.address, city: info.city || client.city,
                            state: info.state || client.state, pincode: info.pincode || client.pincode,
                        }
                    });
                    updated++;
                } else {
                    await tx.client.create({ data: { personId: person.id, companyName: vendorName, type: 'VENDOR', billingType: info.gstin ? 'GST' : 'NON_GST', ...info } });
                    created++;
                }
            } catch (e) { errorList.push(`Row ${i + 2} (${vendorName}): ${e.message}`); skipped++; }
        }
    }, { timeout: 60000 });
    return { totalRecords: dataRows.length, imported: created + updated, created, updated, skipped, errorList };
}


// ============================================
// PARSER: Clients Export (contact list only)
// ============================================
async function parseClientsExport(rows) {
    const errorList = [];
    let created = 0, updated = 0, skipped = 0;
    const dataRows = rows.slice(1);

    await prisma.$transaction(async (tx) => {
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const clientName = String(row[0] || '').trim();
            if (!clientName) { skipped++; continue; }
            try {
                const info = {
                    email: String(row[2] || '').trim() || null, phone: String(row[3] || '').trim() || null,
                    address: String(row[4] || '').trim() || null, pincode: String(row[5] || '').trim() || null,
                    city: String(row[6] || '').trim() || null, state: String(row[7] || '').trim() || null,
                    gstin: String(row[15] || '').trim() || null, pan: String(row[17] || '').trim() || null,
                };
                let person = await tx.person.findUnique({ where: { name: clientName } });
                if (!person) person = await tx.person.create({ data: { name: clientName } });
                let client = await tx.client.findFirst({ where: { personId: person.id } });
                if (client) {
                    await tx.client.update({
                        where: { id: client.id }, data: {
                            type: client.type === 'VENDOR' ? 'BOTH' : 'CUSTOMER',
                            gstin: info.gstin || client.gstin, pan: info.pan || client.pan,
                            email: info.email || client.email, phone: info.phone || client.phone,
                            address: info.address || client.address, city: info.city || client.city,
                            state: info.state || client.state, pincode: info.pincode || client.pincode,
                        }
                    });
                    updated++;
                } else {
                    await tx.client.create({ data: { personId: person.id, companyName: clientName, type: 'CUSTOMER', billingType: info.gstin ? 'GST' : 'NON_GST', ...info } });
                    created++;
                }
            } catch (e) { errorList.push(`Row ${i + 2} (${clientName}): ${e.message}`); skipped++; }
        }
    }, { timeout: 60000 });
    return { totalRecords: dataRows.length, imported: created + updated, created, updated, skipped, errorList };
}


// ============================================
// PARSER: Sales By Product/Service
// ============================================
async function parseSalesByProductExport(rows) {
    const errorList = [];
    let created = 0, updated = 0, skipped = 0;
    let headerIdx = -1;
    for (let i = 0; i < Math.min(10, rows.length); i++) {
        if (String(rows[i][0] || '').trim() === 'Item Name') { headerIdx = i; break; }
    }
    if (headerIdx === -1) return { totalRecords: 0, imported: 0, created: 0, updated: 0, skipped: 0, errorList: ['No header found'] };
    const dataRows = rows.slice(headerIdx + 1);

    await prisma.$transaction(async (tx) => {
        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];
            const name = String(row[0] || '').trim();
            if (!name) { skipped++; continue; }
            try {
                const existing = await tx.product.findFirst({ where: { name } });
                if (existing) {
                    await tx.product.update({
                        where: { id: existing.id }, data: {
                            purchasePrice: parseFloat(row[1]) || existing.purchasePrice,
                            sellingPrice: parseFloat(row[2]) || existing.sellingPrice,
                            unit: String(row[3] || '').trim() || existing.unit,
                            sku: String(row[13] || '').trim() || existing.sku,
                        }
                    });
                    updated++;
                } else {
                    await tx.product.create({
                        data: {
                            name, purchasePrice: parseFloat(row[1]) || 0, sellingPrice: parseFloat(row[2]) || 0,
                            unit: String(row[3] || '').trim() || null, currentStock: parseFloat(row[4]) || 0,
                            openingStock: parseFloat(row[4]) || 0, gstRate: 18, lowStockAlert: 0, isActive: true,
                        }
                    });
                    created++;
                }
            } catch (e) { errorList.push(`Row ${headerIdx + 2 + i} (${name}): ${e.message}`); skipped++; }
        }
    }, { timeout: 120000 });
    return { totalRecords: dataRows.length, imported: created + updated, created, updated, skipped, errorList };
}


// ============================================
// PARSER: Inventory & Sales Export (Account-grouped)
// ============================================
async function parseSalesExport(rows, firmId) {
    const errorList = [];
    let imported = 0, skipped = 0;
    const accounts = [];
    let currentAccount = null, currentInvoice = null;

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const colC = String(row[2] || '');
        const colA = String(row[0] || '');
        if (colC.includes('Account:')) {
            if (currentAccount) { if (currentInvoice) currentAccount.invoices.push(currentInvoice); accounts.push(currentAccount); }
            const parts = colC.split('\n');
            const name = parts[0].replace('Account:', '').trim();
            let gstin = null;
            for (const p of parts) { if (p.includes('GSTIN No.:')) gstin = p.replace('GSTIN No.:', '').trim() || null; }
            currentAccount = { name, gstin, invoices: [] }; currentInvoice = null; continue;
        }
        if (colA === 'Date') continue;
        if (String(row[3] || '').toLowerCase() === 'total') { if (currentInvoice) { currentAccount?.invoices.push(currentInvoice); currentInvoice = null; } continue; }
        if (!colC && !colA) continue;
        if (currentAccount) {
            const date = colA || null; const docNo = String(row[1] || ''); const itemDetails = colC;
            const qty = parseFloat(row[4]) || 0;
            if (!itemDetails || qty === 0) continue;
            if (date && docNo) { if (currentInvoice) currentAccount.invoices.push(currentInvoice); currentInvoice = { docNo, date: parseFlexDate(date), items: [] }; }
            if (currentInvoice) { currentInvoice.items.push({ description: itemDetails, sku: String(row[3] || '') || null, quantity: qty, unit: String(row[5] || '') || null, rate: parseFloat(row[6]) || 0, amount: parseFloat(row[7]) || 0 }); }
        }
    }
    if (currentAccount) { if (currentInvoice) currentAccount.invoices.push(currentInvoice); accounts.push(currentAccount); }

    const result = await prisma.$transaction(async (tx) => {
        const productCache = new Map(), clientCache = new Map();
        let invoiceCount = 0, productCount = 0, clientCount = 0;
        for (const account of accounts) {
            try {
                let client = clientCache.get(account.name);
                if (!client) {
                    let person = await tx.person.findUnique({ where: { name: account.name } });
                    if (!person) person = await tx.person.create({ data: { name: account.name } });
                    client = await tx.client.findFirst({ where: { personId: person.id } });
                    if (!client) { client = await tx.client.create({ data: { personId: person.id, companyName: account.name, gstin: account.gstin, type: 'CUSTOMER' } }); clientCount++; }
                    clientCache.set(account.name, client);
                }
                for (const inv of account.invoices) {
                    try {
                        const existing = await tx.invoice.findFirst({ where: { invoiceNumber: inv.docNo } });
                        if (existing) { skipped++; continue; }
                        const invoiceItems = [];
                        for (const item of inv.items) {
                            let product = productCache.get(item.description);
                            if (!product) { product = await tx.product.findFirst({ where: { name: item.description } }); if (!product) { product = await tx.product.create({ data: { name: item.description, sku: item.sku, unit: item.unit, sellingPrice: item.rate, currentStock: 0 } }); productCount++; } productCache.set(item.description, product); }
                            invoiceItems.push({ productId: product.id, description: item.description, sku: item.sku, quantity: item.quantity, unit: item.unit, rate: item.rate, amount: item.amount, taxableAmount: item.amount, totalAmount: item.amount, sortOrder: invoiceItems.length });
                        }
                        const totalAmount = invoiceItems.reduce((s, i) => s + i.amount, 0);
                        await tx.invoice.create({ data: { firmId, invoiceNumber: inv.docNo, date: inv.date, clientId: client.id, subtotal: totalAmount, taxableAmount: totalAmount, totalAmount, grandTotal: Math.round(totalAmount), balanceDue: Math.round(totalAmount), status: 'UNPAID', notes: 'Imported from SleekBill', items: { create: invoiceItems } } });
                        invoiceCount++; imported++;
                    } catch (e) { errorList.push(`Invoice ${inv.docNo}: ${e.message}`); skipped++; }
                }
            } catch (e) { errorList.push(`Account ${account.name}: ${e.message}`); }
        }
        return { clientCount, productCount, invoiceCount };
    }, { timeout: 120000 });

    return { totalRecords: accounts.reduce((s, a) => s + a.invoices.length, 0), imported, skipped, errorList, ...result };
}


// ============================================
// HELPERS
// ============================================
function parseFlexDate(dateStr) {
    if (!dateStr) return new Date();
    const s = String(dateStr).trim();
    const monthNames = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
    const m1 = s.match(/^(\d{1,2})-(\w{3})-(\d{4})$/);
    if (m1 && monthNames[m1[2]] !== undefined) return new Date(parseInt(m1[3]), monthNames[m1[2]], parseInt(m1[1]));
    const m2 = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
    if (m2) return new Date(parseInt(m2[3]), parseInt(m2[2]) - 1, parseInt(m2[1]));
    return new Date(s);
}

function mapPaymentMethod(method) {
    const m = (method || '').toLowerCase();
    if (m.includes('bank') || m.includes('transfer') || m.includes('neft') || m.includes('rtgs')) return 'BANK';
    if (m.includes('upi')) return 'UPI';
    if (m.includes('cheque') || m.includes('check')) return 'CHEQUE';
    return 'CASH';
}

router.get('/logs', async (req, res) => {
    try {
        const firmId = parseInt(req.query.firmId || req.headers['x-firm-id'] || '1');
        res.json(await prisma.importLog.findMany({
            where: { firmId },
            orderBy: { createdAt: 'desc' }
        }));
    }
    catch (e) { res.status(500).json({ error: 'Failed to fetch logs' }); }
});

module.exports = router;
