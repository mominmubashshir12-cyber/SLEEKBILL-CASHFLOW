"use client";

import { useEffect, useState } from 'react';
import { fetchTransactions, type Transaction, fetchSummary, fetchInsights, type InsightsData, fetchForecast, type ForecastData, fetchCFOAdvice, type CFOData } from '@/app/lib/api';
import { ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import TheOracle from '@/components/TheOracle';
import MoneyFlowChart from '@/components/MoneyFlowChart';
import { Shield, TrendingUp, Wallet, Trophy, Zap, Target, Award, Brain, AlertTriangle, AlertOctagon, CheckCircle, PiggyBank, PieChart as PieChartIcon, Activity, Sparkles } from 'lucide-react';

export default function InsightsPage() {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [insights, setInsights] = useState<InsightsData | null>(null);
    const [forecast, setForecast] = useState<ForecastData | null>(null);
    const [cfoData, setCfoData] = useState<CFOData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                // Fetch each data source individually to handle partial failures
                const [txData, summaryData] = await Promise.all([
                    fetchTransactions({ limit: 1000 }).catch(e => { console.error("Tx fetch failed", e); return []; }),
                    fetchSummary().catch(e => { console.error("Summary fetch failed", e); return null; })
                ]);
                setTransactions(txData || []);
                setSummary(summaryData);

                // Fetch insights features separately to isolate errors
                const [insightsData, forecastData, cfoResponse] = await Promise.all([
                    fetchInsights().catch(e => { console.error("Insights fetch failed", e); return null; }),
                    fetchForecast().catch(e => { console.error("Forecast fetch failed", e); return null; }),
                    fetchCFOAdvice().catch(e => { console.error("CFO fetch failed", e); return null; })
                ]);
                setInsights(insightsData);
                setForecast(forecastData);
                setCfoData(cfoResponse);
            } catch (err) {
                console.error("Failed to load insights", err);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    if (loading) return (
        <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 border-4 border-brand-primary/20 border-t-brand-primary rounded-full animate-spin" />
                <span className="text-text-secondary font-medium animate-pulse">Analyzing Financial Patterns...</span>
            </div>
        </div>
    );

    // --- Data Logic ---
    const totalIncome = transactions.filter(t => t.txType.direction === 'IN').reduce((s, t) => s + Math.abs(t.amount), 0);
    const totalExpense = transactions.filter(t => t.txType.direction === 'OUT').reduce((s, t) => s + Math.abs(t.amount), 0);
    const netCashFlow = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? netCashFlow / totalIncome : 0;

    // Performance Indicator
    const recentTxns = transactions.slice(0, 30);
    const oldTxns = transactions.slice(-30);
    const recentAvg = recentTxns.reduce((s, t) => s + (t.txType.direction === 'IN' ? t.amount : 0), 0) / Math.max(recentTxns.length, 1);
    const oldAvg = oldTxns.reduce((s, t) => s + (t.txType.direction === 'IN' ? t.amount : 0), 0) / Math.max(oldTxns.length, 1);
    const growthTrend = oldAvg > 0 ? (recentAvg - oldAvg) / oldAvg : 0;

    let score = (savingsRate * 500) + (Math.min(growthTrend, 1) * 300) + 200;
    score = Math.max(0, Math.min(1000, Math.round(score)));

    // --- Achievement Engine ---
    const badges = [];
    if (savingsRate > 0.2) badges.push({ icon: '🏦', name: 'Master Saver', desc: 'Saving >20% of total revenue.' });
    if (growthTrend > 0.1) badges.push({ icon: '📈', name: 'Expansionist', desc: 'Growth trend exceeded 10%.' });
    if (score > 800) badges.push({ icon: '🛡️', name: 'Fortress', desc: 'Financial health is in the top decile.' });
    if (transactions.length > 100) badges.push({ icon: '📜', name: 'Chronicler', desc: 'Over 100 operations recorded.' });

    // --- Sankey ---
    const incomeBySource: Record<string, number> = {};
    const expenseByCategory: Record<string, number> = {};
    transactions.forEach(tx => {
        const amount = Math.abs(tx.amount);
        if (tx.txType.direction === 'IN') {
            const source = tx.person?.name || 'Client';
            incomeBySource[source] = (incomeBySource[source] || 0) + amount;
        } else if (tx.txType.direction === 'OUT') {
            const cat = tx.category?.name || 'Other';
            expenseByCategory[cat] = (expenseByCategory[cat] || 0) + amount;
        }
    });

    const nodes = [
        ...Object.keys(incomeBySource).map(name => ({ name })),
        { name: 'Business Vault' },
        ...Object.keys(expenseByCategory).map(name => ({ name }))
    ];
    const nodeMap = new Map(nodes.map((n, i) => [n.name, i]));
    const vaultIdx = nodeMap.get('Business Vault');

    const links = [
        ...Object.entries(incomeBySource).map(([name, value]) => ({ source: nodeMap.get(name) as number, target: vaultIdx as number, value })),
        ...Object.entries(expenseByCategory).map(([name, value]) => ({ source: vaultIdx as number, target: nodeMap.get(name) as number, value }))
    ];

    return (
        <div className="p-8 space-y-10 max-w-7xl mx-auto pb-20 scrollbar-hide">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h1 className="text-4xl font-black text-text-primary tracking-tighter mb-2">INSIGHTS LAB <span className="text-brand-primary">🦄</span></h1>
                    <p className="text-text-secondary font-medium">Advanced algorithmic analysis of your cash ecology.</p>
                </div>
                <TheOracle />
            </header>

            {/* Predictive Flux (Forecast Chart) */}
            {forecast && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-hidden">
                    <div className="absolute -top-20 -right-20 w-64 h-64 bg-cyan-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-2xl">
                                    <Sparkles className="w-6 h-6 text-cyan-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-text-primary">Predictive Flux</h2>
                                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">30-Day Balance Projection</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <div className="text-xs text-text-tertiary uppercase tracking-widest">Projected Close</div>
                                <div className={`text-2xl font-black ${forecast.projectedClose >= 0 ? 'text-cyan-400' : 'text-rose-400'}`}>
                                    ₹{forecast.projectedClose.toLocaleString()}
                                </div>
                            </div>
                        </div>

                        {forecast.hasDanger && (
                            <div className="mb-4 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center gap-3">
                                <AlertTriangle className="w-5 h-5 text-rose-400" />
                                <span className="text-sm text-rose-300">Warning: Negative balance predicted on {forecast.dangerDays.slice(0, 3).join(', ')}</span>
                            </div>
                        )}

                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={forecast.forecast}>
                                    <defs>
                                        <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.4} />
                                            <stop offset="100%" stopColor="#06b6d4" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="day" tick={{ fill: '#6b7280', fontSize: 10 }} tickLine={false} axisLine={false} interval={4} />
                                    <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                                    <Tooltip
                                        contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.3)' }}
                                        labelStyle={{ color: '#94a3b8' }}
                                        formatter={(value) => [`₹${Number(value).toLocaleString()}`, 'Balance']}
                                    />
                                    <ReferenceLine y={0} stroke="#f43f5e" strokeDasharray="4 4" />
                                    <Area type="monotone" dataKey="balance" stroke="#06b6d4" strokeWidth={2} fill="url(#forecastGradient)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        <div className="mt-4 flex items-center gap-6 text-sm">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full bg-cyan-500" />
                                <span className="text-text-secondary">Daily Burn: ₹{forecast.dailyBurnRate.toLocaleString()}/day</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* The Architect (CFO Advice Board) */}
            {cfoData && cfoData.advice.length > 0 && (
                <div className="card-premium p-8 rounded-[40px] relative overflow-visible">
                    <div className="absolute -top-20 -left-20 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl" />
                    <div className="relative z-10">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-2xl">
                                    <Brain className="w-6 h-6 text-purple-400" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-text-primary">The Architect</h2>
                                    <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">
                                        {cfoData.geminiEnabled ? 'AI-Powered Financial Advisory' : 'Rule-Based Financial Advisory'}
                                    </p>
                                </div>
                            </div>
                            {cfoData.geminiEnabled && (
                                <span className="px-3 py-1 bg-purple-500/20 text-purple-300 text-[10px] font-black uppercase tracking-widest rounded-full flex items-center gap-1.5">
                                    <Sparkles className="w-3 h-3" /> Gemini
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {cfoData.advice.map((item) => {
                                const priorityStyles = {
                                    high: 'border-rose-500/30 bg-rose-500/5',
                                    medium: 'border-amber-500/30 bg-amber-500/5',
                                    low: 'border-emerald-500/30 bg-emerald-500/5'
                                };
                                const iconColors = {
                                    high: 'text-rose-400',
                                    medium: 'text-amber-400',
                                    low: 'text-emerald-400'
                                };
                                const IconComponent = item.priority === 'high' ? AlertOctagon :
                                    item.priority === 'medium' ? AlertTriangle : CheckCircle;

                                return (
                                    <div key={item.id} className={`p-5 rounded-3xl border ${priorityStyles[item.priority]} transition-all hover:scale-[1.02]`}>
                                        <div className="flex items-start gap-4">
                                            <div className={`p-2.5 rounded-xl bg-white/5 ${iconColors[item.priority]}`}>
                                                <IconComponent className="w-5 h-5" />
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <h3 className="font-bold text-white">{item.title}</h3>
                                                    {item.source === 'ai' && (
                                                        <span className="px-1.5 py-0.5 bg-purple-500/20 text-purple-300 text-[8px] font-black uppercase rounded">AI</span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-text-secondary leading-relaxed">{item.message}</p>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Health Meter */}
                <div className="card-premium p-8 rounded-[40px] flex flex-col items-center relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-8 opacity-10">
                        <Shield className="w-24 h-24 text-brand-primary" />
                    </div>

                    <h2 className="text-xl font-bold text-text-primary mb-8 self-start">Business Health</h2>

                    <div className="relative w-72 h-44">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={[{ value: score }, { value: 1000 - score }]}
                                    cx="50%"
                                    cy="100%"
                                    startAngle={180}
                                    endAngle={0}
                                    innerRadius={90}
                                    outerRadius={110}
                                    paddingAngle={0}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    <Cell fill="url(#gaugeGradient)" />
                                    <Cell fill="rgba(255,255,255,0.05)" />
                                </Pie>
                                <defs>
                                    <linearGradient id="gaugeGradient" x1="0" y1="0" x2="1" y2="0">
                                        <stop offset="0%" stopColor="#f43f5e" />
                                        <stop offset="50%" stopColor="#fbbf24" />
                                        <stop offset="100%" stopColor="#10b981" />
                                    </linearGradient>
                                </defs>
                            </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
                            <span className="text-6xl font-black text-white tracking-tighter">{score}</span>
                            <span className={`text-xs font-black uppercase tracking-[0.2em] mt-2 ${score > 700 ? 'text-brand-emerald' : score > 400 ? 'text-yellow-400' : 'text-brand-rose'}`}>
                                {score > 700 ? 'Robust' : score > 400 ? 'Stable' : 'Critical'}
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 w-full mt-10">
                        <div className="p-5 bg-white/5 rounded-3xl border border-white/5">
                            <div className="flex items-center gap-2 mb-1 text-text-tertiary">
                                <Wallet className="w-3 h-3" />
                                <span className="text-[10px] uppercase font-bold tracking-wider">Savings</span>
                            </div>
                            <div className="text-xl font-bold text-white">{(savingsRate * 100).toFixed(1)}%</div>
                        </div>
                        <div className="p-5 bg-white/5 rounded-3xl border border-white/5">
                            <div className="flex items-center gap-2 mb-1 text-text-tertiary">
                                <TrendingUp className="w-3 h-3" />
                                <span className="text-[10px] uppercase font-bold tracking-wider">Growth</span>
                            </div>
                            <div className={`text-xl font-bold ${growthTrend >= 0 ? 'text-brand-emerald' : 'text-brand-rose'}`}>
                                {(growthTrend * 100).toFixed(1)}%
                            </div>
                        </div>
                    </div>
                </div>

                {/* Achievements Hall */}
                <div className="lg:col-span-2 card-premium p-8 rounded-[40px]">
                    <h2 className="text-xl font-bold text-text-primary mb-8 flex items-center gap-3">
                        <Trophy className="w-6 h-6 text-yellow-400" />
                        Milestones & Badges
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {badges.map((b, i) => (
                            <div key={i} className="flex items-center gap-5 p-5 bg-white/5 rounded-[28px] border border-white/5 hover:bg-white/[0.08] transition-colors cursor-default group">
                                <div className="text-4xl bg-surface p-4 rounded-2xl shadow-inner group-hover:scale-110 transition-transform">{b.icon}</div>
                                <div>
                                    <h3 className="font-bold text-white text-lg">{b.name}</h3>
                                    <p className="text-sm text-text-secondary">{b.desc}</p>
                                </div>
                            </div>
                        ))}
                        {badges.length === 0 && (
                            <div className="col-span-2 p-12 text-center border-2 border-dashed border-white/5 rounded-[28px]">
                                <p className="text-text-tertiary italic">Gather more financial data to unlock your first achievement.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Strategic Insights Section */}
            {insights && (
                <div className="space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 rounded-2xl">
                            <Zap className="w-5 h-5 text-violet-400" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-text-primary tracking-tight">Strategic Insights</h2>
                            <p className="text-[10px] font-black text-text-tertiary uppercase tracking-widest">Historical Performance Analysis • {insights.monthsAnalyzed} Months</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {/* Avg Monthly Turnover Card */}
                        <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-violet-600/20 via-purple-600/10 to-fuchsia-600/20 border border-violet-500/20 group hover:border-violet-500/40 transition-all duration-500">
                            <div className="absolute -top-16 -right-16 w-48 h-48 bg-violet-500/10 rounded-full blur-3xl group-hover:bg-violet-500/20 transition-all duration-700" />
                            <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-fuchsia-500/10 rounded-full blur-2xl group-hover:bg-fuchsia-500/15 transition-all duration-700" />
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 bg-violet-500/20 rounded-xl group-hover:scale-110 transition-transform duration-300">
                                        <TrendingUp className="w-5 h-5 text-violet-400" />
                                    </div>
                                    <span className="text-[10px] font-black text-violet-300/70 uppercase tracking-[0.2em]">Avg Monthly Turnover</span>
                                </div>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-violet-300/60 text-xl font-light">₹</span>
                                    <span className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-300 to-fuchsia-300 tracking-tighter">
                                        {insights.avgMonthlyTurnover.toLocaleString()}
                                    </span>
                                </div>
                                <p className="mt-3 text-xs font-medium text-violet-300/50">Average income generated per month based on historical data.</p>
                            </div>
                        </div>

                        {/* Avg Monthly Profit Card */}
                        <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-emerald-600/20 via-green-600/10 to-teal-600/20 border border-emerald-500/20 group hover:border-emerald-500/40 transition-all duration-500">
                            <div className="absolute -top-16 -right-16 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl group-hover:bg-emerald-500/20 transition-all duration-700" />
                            <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-teal-500/10 rounded-full blur-2xl group-hover:bg-teal-500/15 transition-all duration-700" />
                            <div className="relative z-10">
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="p-2.5 bg-emerald-500/20 rounded-xl group-hover:scale-110 transition-transform duration-300">
                                        <Target className="w-5 h-5 text-emerald-400" />
                                    </div>
                                    <span className="text-[10px] font-black text-emerald-300/70 uppercase tracking-[0.2em]">Avg Monthly Profit</span>
                                </div>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-emerald-300/60 text-xl font-light">₹</span>
                                    <span className={`text-4xl font-black tracking-tighter ${insights.avgMonthlyProfit >= 0 ? 'text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 to-teal-300' : 'text-rose-400'}`}>
                                        {insights.avgMonthlyProfit >= 0 ? '+' : ''}{insights.avgMonthlyProfit.toLocaleString()}
                                    </span>
                                </div>
                                <p className="mt-3 text-xs font-medium text-emerald-300/50">Net profit after expenses, averaged across all months.</p>
                            </div>
                        </div>

                        {/* Highest Month Card */}
                        {insights.highestMonth && (
                            <div className="relative overflow-hidden rounded-[32px] p-6 bg-gradient-to-br from-amber-600/20 via-orange-600/10 to-yellow-600/20 border border-amber-500/20 group hover:border-amber-500/40 transition-all duration-500">
                                <div className="absolute -top-16 -right-16 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl group-hover:bg-amber-500/20 transition-all duration-700" />
                                <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-yellow-500/10 rounded-full blur-2xl group-hover:bg-yellow-500/15 transition-all duration-700" />
                                <div className="relative z-10">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="p-2.5 bg-amber-500/20 rounded-xl group-hover:scale-110 transition-transform duration-300">
                                            <Award className="w-5 h-5 text-amber-400" />
                                        </div>
                                        <span className="text-[10px] font-black text-amber-300/70 uppercase tracking-[0.2em]">Strategic Peak</span>
                                    </div>
                                    <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-yellow-300 tracking-tight">
                                        {insights.highestMonth.label}
                                    </div>
                                    <div className="mt-2 flex items-baseline gap-1">
                                        <span className="text-amber-300/60 text-sm font-light">Profit: ₹</span>
                                        <span className="text-xl font-bold text-amber-200">
                                            {insights.highestMonth.profit.toLocaleString()}
                                        </span>
                                    </div>
                                    <p className="mt-3 text-xs font-medium text-amber-300/50">Your best performing month with highest net profit.</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Money Flow Visualizer */}
            <MoneyFlowChart transactions={transactions} />
        </div>
    );
}
