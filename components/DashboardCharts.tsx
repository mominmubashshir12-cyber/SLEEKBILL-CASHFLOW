"use client";

import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { API_BASE_URL } from '@/app/lib/api';

interface TrendData {
    name: string;
    income: number;
    expense: number;
    [key: string]: any;
}

interface SpendingData {
    name: string;
    value: number;
    [key: string]: any;
}

const COLORS = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#F43F5E', '#6366F1'];

export default function DashboardCharts() {
    const [trendData, setTrendData] = useState<TrendData[]>([]);
    const [spendingData, setSpendingData] = useState<SpendingData[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function loadData() {
            try {
                const [trendRes, spendingRes] = await Promise.all([
                    fetch(`${API_BASE_URL}/analytics/trend`),
                    fetch(`${API_BASE_URL}/analytics/spending`)
                ]);

                if (trendRes.ok) setTrendData(await trendRes.json());
                if (spendingRes.ok) setSpendingData(await spendingRes.json());
            } catch (err) {
                console.error("Failed to load analytics", err);
            } finally {
                setLoading(false);
            }
        }
        loadData();
    }, []);

    if (loading) return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <div className="h-80 animate-pulse bg-white/5 rounded-[32px]"></div>
            <div className="h-80 animate-pulse bg-white/5 rounded-[32px]"></div>
        </div>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Cash Flow Trend */}
            <div className="card-premium p-8 rounded-[40px]">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="text-text-primary font-bold text-lg tracking-tight">Financial Velocity</h3>
                    <div className="text-[10px] uppercase tracking-widest text-text-tertiary font-black">Last 12 Months</div>
                </div>

                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendData}>
                            <defs>
                                <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                                </linearGradient>
                                <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.1)" vertical={false} />
                            <XAxis
                                dataKey="name"
                                stroke="#94a3b8"
                                tick={{ fontSize: 10, fontWeight: 600 }}
                                axisLine={false}
                                tickLine={false}
                                dy={10}
                            />
                            <YAxis
                                stroke="#94a3b8"
                                tick={{ fontSize: 10, fontWeight: 600 }}
                                tickFormatter={(val) => `₹${val / 1000}k`}
                                axisLine={false}
                                tickLine={false}
                            />
                            <Tooltip content={({ active, payload, label }) => {
                                if (active && payload && payload.length) {
                                    return (
                                        <div className="card-premium px-4 py-3 rounded-xl border border-border-base shadow-xl">
                                            <p className="text-[10px] font-black uppercase tracking-widest text-text-tertiary mb-2">{label}</p>
                                            {payload.map((p, i) => (
                                                <div key={i} className="flex items-center gap-2 mb-1 last:mb-0">
                                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                                                    <span className="text-xs font-bold text-text-secondary w-16">{p.name}:</span>
                                                    <span className="text-sm font-black text-text-primary tabular-nums">
                                                        ₹{Number(p.value).toLocaleString()}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                }
                                return null;
                            }} />
                            <Area type="monotone" dataKey="income" name="Income" stroke="#10B981" strokeWidth={3} fillOpacity={1} fill="url(#colorIncome)" />
                            <Area type="monotone" dataKey="expense" name="Expense" stroke="#F43F5E" strokeWidth={3} fillOpacity={1} fill="url(#colorExpense)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Spending Distribution */}
            <div className="card-premium p-8 rounded-[40px]">
                <div className="flex justify-between items-center mb-8">
                    <h3 className="text-text-primary font-bold text-lg tracking-tight">Capital Allocation</h3>
                    <div className="text-[10px] uppercase tracking-widest text-text-tertiary font-black">By Category</div>
                </div>

                <div className="h-64 flex items-center justify-center">
                    {spendingData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={spendingData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={90}
                                    paddingAngle={8}
                                    dataKey="value"
                                    stroke="none"
                                >
                                    {spendingData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const data = payload[0].payload;
                                        return (
                                            <div className="card-premium px-4 py-3 rounded-xl border border-border-base shadow-xl flex flex-col items-center">
                                                <p className="text-[10px] font-black uppercase tracking-widest text-text-tertiary mb-1">
                                                    {data.name}
                                                </p>
                                                <p className="text-lg font-bold text-text-primary tabular-nums">
                                                    ₹{Number(data.value).toLocaleString()}
                                                </p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }} />
                                <Legend
                                    layout="vertical"
                                    align="right"
                                    verticalAlign="middle"
                                    iconType="circle"
                                    wrapperStyle={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--color-text-tertiary)' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="text-text-tertiary italic flex flex-col items-center gap-2">
                            <span className="text-3xl opacity-20">📊</span>
                            <span>No spend data detected</span>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
