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
}

export async function fetchTransactions(params: FetchTransactionsParams = {}): Promise<Transaction[]> {
    const url = new URL(`${API_BASE_URL}/transactions`);
    if (params.startDate) url.searchParams.append('startDate', params.startDate);
    if (params.endDate) url.searchParams.append('endDate', params.endDate);
    if (params.categoryId) url.searchParams.append('categoryId', params.categoryId.toString());
    if (params.personId) url.searchParams.append('personId', params.personId.toString());
    if (params.limit) url.searchParams.append('limit', params.limit.toString());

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

export async function fetchInsights(): Promise<InsightsData> {
    const res = await fetch(`${API_BASE_URL}/analytics/insights`);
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

export async function fetchForecast(): Promise<ForecastData> {
    const res = await fetch(`${API_BASE_URL}/analytics/forecast`);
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

export async function fetchCFOAdvice(): Promise<CFOData> {
    const res = await fetch(`${API_BASE_URL}/analytics/cfo`);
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

export async function fetchOptimization(): Promise<OptimizationData> {
    const res = await fetch(`${API_BASE_URL}/analytics/optimization`);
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
