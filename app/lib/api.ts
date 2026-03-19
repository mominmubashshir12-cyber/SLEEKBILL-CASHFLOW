export const API_BASE_URL = 'http://localhost:3456/api';

export interface TxType {
    id: number;
    name: string;
    direction: 'IN' | 'OUT';
}

export interface Category {
    id: number;
    name: string;
}

export interface Person {
    id: number;
    name: string;
}

export interface User {
    username: string;
}

export interface Transaction {
    id: number;
    date: string;
    amount: number;
    signedAmount: number;
    note?: string;
    txType: TxType;
    category?: Category;
    person?: Person;
    user?: User;
}

export interface SummaryData {
    currentBalance: number;
    todayIn: number;
    todayOut: number;
}

// Fetchers
export async function fetchSummary(): Promise<SummaryData> {
    const res = await fetch(`${API_BASE_URL}/summary`);
    if (!res.ok) throw new Error("Failed to fetch summary");
    return res.json();
}

export interface FetchTransactionsParams {
    startDate?: string;
    endDate?: string;
    categoryId?: number;
    personId?: number;
    limit?: number;
    firmId?: number;
}

export async function fetchTransactions(params: FetchTransactionsParams = {}): Promise<Transaction[]> {
    const url = new URL(`${API_BASE_URL}/transactions`);
    if (params.startDate) url.searchParams.append('startDate', params.startDate);
    if (params.endDate) url.searchParams.append('endDate', params.endDate);
    if (params.categoryId) url.searchParams.append('categoryId', params.categoryId.toString());
    if (params.personId) url.searchParams.append('personId', params.personId.toString());
    if (params.limit) url.searchParams.append('limit', params.limit.toString());
    if (params.firmId) url.searchParams.append('firmId', params.firmId.toString());

    const res = await fetch(url.toString());
    if (!res.ok) throw new Error("Failed to fetch transactions");
    return res.json();
}

export async function fetchCategories(): Promise<Category[]> {
    const res = await fetch(`${API_BASE_URL}/categories`);
    if (!res.ok) throw new Error("Failed to fetch categories");
    return res.json();
}

export async function fetchPersons(): Promise<Person[]> {
    const res = await fetch(`${API_BASE_URL}/persons`);
    if (!res.ok) throw new Error("Failed to fetch persons");
    return res.json();
}

export async function fetchTxTypes(): Promise<TxType[]> {
    const res = await fetch(`${API_BASE_URL}/tx-types`);
    if (!res.ok) throw new Error("Failed to fetch tx types");
    return res.json();
}

export async function fetchUsers(): Promise<any[]> {
    const res = await fetch(`${API_BASE_URL}/users`);
    if (!res.ok) throw new Error("Failed to fetch users");
    return res.json();
}

// Strategic Insights
export interface InsightsData {
    avgMonthlyTurnover: number;
    avgMonthlyProfit: number;
    highestMonth: {
        label: string;
        profit: number;
        turnover: number;
    } | null;
    monthsAnalyzed: number;
    totalTurnover: number;
    totalProfit: number;
}

export async function fetchInsights(firmId?: number): Promise<InsightsData> {
    const url = new URL(`${API_BASE_URL}/analytics/insights`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error("Failed to fetch insights");
    return res.json();
}

// Predictive Flux (Forecast)
export interface ForecastEvent {
    name: string;
    amount: number;
}

export interface ForecastDay {
    date: string;
    day: string;
    balance: number;
    events?: ForecastEvent[];
}

export interface ForecastData {
    forecast: ForecastDay[];
    projectedClose: number;
    dailyBurnRate: number;
    dangerDays: string[];
    hasDanger: boolean;
}

export async function fetchForecast(firmId?: number): Promise<ForecastData> {
    const url = new URL(`${API_BASE_URL}/analytics/forecast`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error("Failed to fetch forecast");
    return res.json();
}

// The Architect (CFO Advice)
export interface CFOAdvice {
    id: string;
    title: string;
    message: string;
    priority: 'high' | 'medium' | 'low';
    source: 'ai' | 'rule';
}

export interface CFOMetrics {
    totalIncome: number;
    totalExpense: number;
    netCashFlow: number;
    savingsRate: number;
    transactionCount: number;
    topCategory: { name: string; amount: number } | null;
}

export interface CFOData {
    advice: CFOAdvice[];
    metrics: CFOMetrics;
    geminiEnabled: boolean;
}

export async function fetchCFOAdvice(firmId?: number): Promise<CFOData> {
    const url = new URL(`${API_BASE_URL}/analytics/cfo`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error("Failed to fetch CFO advice");
    return res.json();
}

// Expense Optimization
export interface OptimizationSuggestion {
    id: string;
    type: 'warning' | 'tip' | 'info';
    title: string;
    message: string;
    potentialSavings: number | null;
    category?: string;
    action?: string;
}

export interface RecurringExpense {
    party: string;
    count: number;
    totalAmount: number;
    avgAmount: number;
}

export interface OptimizationData {
    suggestions: OptimizationSuggestion[];
    categoryBreakdown: { name: string; amount: number; type: string }[];
    recurringExpenses: RecurringExpense[];
    summary: {
        totalAnalyzed: number;
        period: string;
        suggestionsCount: number;
    };
}

export async function fetchOptimization(firmId?: number): Promise<OptimizationData> {
    const url = new URL(`${API_BASE_URL}/analytics/optimization`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error("Failed to fetch optimization data");
    return res.json();
}

// AI Smart Parse
export interface AITransaction {
    date: string;
    amount: number;
    description: string;
    type: 'EXPENSE' | 'INCOME';
    categoryGuess?: string;
}

export async function parseTextWithAI(text: string, image?: string): Promise<AITransaction[]> {
    const res = await fetch(`${API_BASE_URL}/ai/parse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, image })
    });
    if (!res.ok) {
        if (res.status === 503) throw new Error("Gemini API key not configured");
        throw new Error("Failed to parse content with AI");
    }
    return res.json();
}

// ============================================
// SLEEKBILL INTEGRATION - Types & API Functions
// ============================================

// --- Product Types ---
export interface Product {
    id: number;
    name: string;
    sku?: string;
    description?: string;
    unit?: string;
    purchasePrice: number;
    sellingPrice: number;
    hsnCode?: string;
    gstRate: number;
    openingStock: number;
    currentStock: number;
    lowStockAlert: number;
    isActive: boolean;
    createdAt: string;
    _count?: { invoiceItems: number; purchaseItems: number };
}

export interface StockMovement {
    id: number;
    productId: number;
    type: 'IN' | 'OUT' | 'ADJUSTMENT';
    quantity: number;
    reference?: string;
    note?: string;
    createdAt: string;
}

// --- Client Types ---
export interface Client {
    id: number;
    companyName: string | null;
    gstin: string | null;
    type: 'CUSTOMER' | 'VENDOR' | 'BOTH';
    phone: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    personId: number | null;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
    person?: { id: number; name: string };
    _count?: { invoices: number; purchaseBills: number };
    outstandingBalance?: number;
    summary?: { totalInvoiced: number };
}

// --- Invoice Types ---
export interface InvoiceItem {
    id?: number;
    productId?: number;
    product?: Product;
    description: string;
    sku?: string;
    quantity: number;
    unit?: string;
    rate: number;
    amount: number;
    discountPercent?: number;
    discountAmount?: number;
    taxableAmount: number;
    gstRate: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalAmount: number;
}

export interface Invoice {
    id: number;
    invoiceNumber: string;
    date: string;
    dueDate?: string;
    clientId: number;
    client?: Client;
    subtotal: number;
    discountAmount: number;
    taxableAmount: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalTax: number;
    totalAmount: number;
    grandTotal: number;
    roundOff: number;
    status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'CANCELLED';
    amountPaid: number;
    balanceDue: number;
    notes?: string;
    terms?: string;
    items?: InvoiceItem[];
    payments?: PaymentRecord[];
}

export interface PurchaseBill {
    id: number;
    billNumber: string;
    vendorBillNo?: string;
    date: string;
    dueDate?: string;
    clientId: number;
    client?: Client;
    grandTotal: number;
    status: string;
    amountPaid: number;
    balanceDue: number;
    items?: any[];
}

export interface PaymentRecord {
    id: number;
    date: string;
    amount: number;
    type: 'RECEIVED' | 'MADE';
    mode: string;
    reference?: string;
    note?: string;
}

export interface ImportResult {
    success: boolean;
    format: 'ITEMS' | 'INVENTORY_SALES';
    summary: {
        totalRecords: number;
        imported: number;
        created?: number;
        updated?: number;
        skipped: number;
        errors: string[];
        // Sales-specific
        totalAccounts?: number;
        clientCount?: number;
        productCount?: number;
        invoiceCount?: number;
        // Items-specific
        updatedCount?: number;
    };
}

// --- Product API ---
export async function fetchProducts(params: { search?: string; isActive?: boolean; lowStock?: boolean; firmId?: number } = {}): Promise<Product[]> {
    const url = new URL(`${API_BASE_URL}/products`);
    if (params.search) url.searchParams.append('search', params.search);
    if (params.isActive !== undefined) url.searchParams.append('isActive', String(params.isActive));
    if (params.lowStock) url.searchParams.append('lowStock', 'true');
    if (params.firmId) url.searchParams.append('firmId', params.firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch products');
    return res.json();
}

export interface InventoryStats {
    stockMovements: { date: string; in: number; out: number; dayString: string }[];
    topSellers: { name: string; quantity: number }[];
}

export async function fetchInventoryStats(): Promise<InventoryStats> {
    const res = await fetch(`${API_BASE_URL}/products/dashboard/stats`);
    if (!res.ok) throw new Error('Failed to fetch inventory stats');
    return res.json();
}

export async function fetchProduct(id: number): Promise<Product & { stockMovements: StockMovement[] }> {
    const res = await fetch(`${API_BASE_URL}/products/${id}`);
    if (!res.ok) throw new Error('Failed to fetch product');
    return res.json();
}

export async function createProduct(data: Partial<Product>): Promise<Product> {
    const res = await fetch(`${API_BASE_URL}/products`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Failed to create product'); }
    return res.json();
}

export async function updateProduct(id: number, data: Partial<Product>): Promise<Product> {
    const res = await fetch(`${API_BASE_URL}/products/${id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update product');
    return res.json();
}

export async function deleteProduct(id: number): Promise<void> {
    const res = await fetch(`${API_BASE_URL}/products/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete product');
}

export async function adjustStock(productId: number, data: { quantity: number; type: 'IN' | 'OUT'; note?: string }): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/products/${productId}/adjust-stock`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Failed to adjust stock');
    }
    return res.json();
}

// --- Client API ---
export async function fetchClients(params: { search?: string; type?: string; firmId?: number } = {}): Promise<Client[]> {
    const url = new URL(`${API_BASE_URL}/clients`);
    if (params.search) url.searchParams.append('search', params.search);
    if (params.type) url.searchParams.append('type', params.type);
    if (params.firmId) url.searchParams.append('firmId', params.firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch clients');
    return res.json();
}

export async function fetchClient(id: number): Promise<Client & { summary: any }> {
    const res = await fetch(`${API_BASE_URL}/clients/${id}`);
    if (!res.ok) throw new Error('Failed to fetch client');
    return res.json();
}

export async function createClient(data: Partial<Client> & { companyName?: string; contactName?: string }): Promise<Client> {
    const res = await fetch(`${API_BASE_URL}/clients`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create client');
    return res.json();
}

export async function updateClient(id: number, data: Partial<Client> & { companyName?: string; contactName?: string; pan?: string; billingType?: string }): Promise<Client> {
    const res = await fetch(`${API_BASE_URL}/clients/${id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error((err as any).error || 'Failed to update client'); }
    return res.json();
}

export async function fetchClientStatement(clientId: number, params: { startDate?: string; endDate?: string } = {}): Promise<any> {
    const url = new URL(`${API_BASE_URL}/clients/${clientId}/statement`);
    if (params.startDate) url.searchParams.append('startDate', params.startDate);
    if (params.endDate) url.searchParams.append('endDate', params.endDate);
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch statement');
    return res.json();
}

// --- Invoice API ---
export async function fetchInvoices(params: { status?: string; clientId?: number; startDate?: string; endDate?: string; search?: string } = {}): Promise<Invoice[]> {
    const url = new URL(`${API_BASE_URL}/invoices`);
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined) url.searchParams.append(k, String(v)); });
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch invoices');
    return res.json();
}

export async function fetchInvoice(id: number): Promise<Invoice> {
    const res = await fetch(`${API_BASE_URL}/invoices/${id}`);
    if (!res.ok) throw new Error('Failed to fetch invoice');
    return res.json();
}

export async function fetchNextInvoiceNumber(): Promise<{ nextNumber: string }> {
    const res = await fetch(`${API_BASE_URL}/invoices/next-number`);
    return res.json();
}

export async function createInvoice(data: any): Promise<Invoice> {
    const res = await fetch(`${API_BASE_URL}/invoices`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.error || 'Failed to create invoice'); }
    return res.json();
}

export async function recordInvoicePayment(invoiceId: number, data: { amount: number; date?: string; mode?: string; reference?: string; note?: string }): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/invoices/${invoiceId}/record-payment`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to record payment');
    return res.json();
}

// --- Purchase Bill API ---
export async function fetchPurchaseBills(params: { status?: string; clientId?: number } = {}): Promise<PurchaseBill[]> {
    const url = new URL(`${API_BASE_URL}/purchase-bills`);
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined) url.searchParams.append(k, String(v)); });
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch purchase bills');
    return res.json();
}

export async function createPurchaseBill(data: any): Promise<PurchaseBill> {
    const res = await fetch(`${API_BASE_URL}/purchase-bills`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create purchase bill');
    return res.json();
}

export async function fetchPurchaseBill(id: number): Promise<PurchaseBill & { items: any[]; payments: any[] }> {
    const res = await fetch(`${API_BASE_URL}/purchase-bills/${id}`);
    if (!res.ok) throw new Error('Failed to fetch purchase bill');
    return res.json();
}

export async function recordPurchaseBillPayment(billId: number, data: { amount: number; date?: string; mode?: string; reference?: string; note?: string }): Promise<any> {
    const res = await fetch(`${API_BASE_URL}/purchase-bills/${billId}/record-payment`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to record payment');
    return res.json();
}

// --- SleekBill Import API ---
export async function importSleekBill(file: File, firmId?: number): Promise<ImportResult> {
    const formData = new FormData();
    formData.append('file', file);
    if (firmId) formData.append('firmId', firmId.toString());
    // Do NOT set Content-Type header — browser sets it automatically with the multipart boundary
    const res = await fetch(`${API_BASE_URL}/import/sleekbill`, {
        method: 'POST',
        body: formData,
    });
    if (!res.ok) {
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/html')) {
            throw new Error(`Import route not found (${res.status}). The API server may be using an old binary — please reinstall v0.1.120+`);
        }
        const err = await res.json().catch(() => ({ error: 'Import failed' }));
        throw new Error(err.error || 'Import failed');
    }
    return res.json();
}

export async function fetchImportLogs(firmId?: number): Promise<any[]> {
    const url = new URL(`${API_BASE_URL}/import/logs`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch import logs');
    return res.json();
}

// ==========================================
// REPORTS EXPORTS
// ==========================================

export interface PnLReportData {
    accrual: { income: number; expense: number; profit: number };
    cash: { income: number; expense: number; profit: number };
    byFirm?: {
        firm: { id: number; name: string; code: string };
        accrual: { income: number; expense: number; profit: number };
        cash: { income: number; expense: number; profit: number };
    }[];
}

export async function fetchPnLReport(params?: { startDate?: string; endDate?: string; firmId?: number | 'ALL' }): Promise<PnLReportData> {
    const q = new URLSearchParams();
    if (params?.startDate) q.append('startDate', params.startDate);
    if (params?.endDate) q.append('endDate', params.endDate);
    if (params?.firmId) q.append('firmId', params.firmId.toString());
    const res = await fetch(`${API_BASE_URL}/reports/pnl?${q.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch PnL');
    return res.json();
}

interface ArApClient {
    clientId: number;
    name: string;
    outstanding: number;
    overdue: number;
    firm?: { id: number; name: string; code: string } | null;
}

export interface ArApReportData {
    ar: ArApClient[];
    ap: ArApClient[];
}

export async function fetchArApReport(firmId?: number | 'ALL'): Promise<ArApReportData> {
    const url = new URL(`${API_BASE_URL}/reports/ar-ap`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch AR/AP');
    return res.json();
}

export interface LedgerEntry {
    date: string;
    type: 'INVOICE' | 'BILL' | 'PAYMENT_RECEIVED' | 'PAYMENT_MADE';
    ref: string;
    debit: number;
    credit: number;
    balance: number;
    note: string;
}

export interface ClientLedgerData {
    client: { id: number; name: string; type: string };
    closingBalance: number;
    entries: LedgerEntry[];
}

export async function fetchClientLedger(clientId: number, firmId?: number): Promise<ClientLedgerData> {
    const url = new URL(`${API_BASE_URL}/reports/ledger/${clientId}`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch Client Ledger');
    return res.json();
}

export interface InventoryValuationData {
    totalValuation: number;
    totalPotentialRevenue: number;
    topProducts: { id: number; name: string; sku: string; stockQuantity: number; costValue: number; retailValue: number; firm?: { id: number; name: string; code: string } | null }[];
    breakdownByFirm?: {
        firm: { id: number; name: string; code: string };
        totalValuation: number;
        totalPotentialRevenue: number;
    }[];
}

export async function fetchInventoryValuation(firmId?: number | 'ALL'): Promise<InventoryValuationData> {
    const url = new URL(`${API_BASE_URL}/reports/inventory-valuation`);
    if (firmId) url.searchParams.append('firmId', firmId.toString());
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch Inventory Valuation');
    return res.json();
}
