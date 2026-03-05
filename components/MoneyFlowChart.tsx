"use client";

import { useMemo, useState } from 'react';
import { Transaction } from '@/app/lib/api';

interface Props {
    transactions: Transaction[];
}

export default function MoneyFlowChart({ transactions }: Props) {
    const [hoveredNode, setHoveredNode] = useState<string | null>(null);

    // Truncate long names to prevent edge overflow
    const truncateName = (name: string, maxLen = 12) => {
        return name.length > maxLen ? name.slice(0, maxLen).trimEnd() + '…' : name;
    };

    // --- 1. Data Processing Engine ---
    const { nodes, totalFlow } = useMemo(() => {
        const incomeMap: Record<string, number> = {};
        const expenseMap: Record<string, number> = {};
        let maxVal = 0;

        transactions.forEach(tx => {
            const amount = Math.abs(tx.amount);
            if (tx.txType.direction === 'IN') {
                const name = tx.person?.name || 'Unknown Source';
                incomeMap[name] = (incomeMap[name] || 0) + amount;
            } else {
                const name = tx.category?.name || 'Unclassified';
                expenseMap[name] = (expenseMap[name] || 0) + amount;
            }
        });

        // Helper to process and limit lists
        const processList = (map: Record<string, number>, type: 'IN' | 'OUT') => {
            let entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
            const total = entries.reduce((sum, e) => sum + e[1], 0);

            // Take top 5, group rest
            if (entries.length > 5) {
                const top5 = entries.slice(0, 5);
                const others = entries.slice(5).reduce((sum, e) => sum + e[1], 0);
                entries = [...top5, ['Others', others]];
            }

            return entries.map(([name, value], i, arr) => {
                maxVal = Math.max(maxVal, value);
                return {
                    id: `${type}-${name}`,
                    name,
                    value,
                    type,
                    percentage: total > 0 ? value / total : 0,
                    normalized: total > 0 ? value / maxVal : 0 // For line thickness relative to max
                };
            });
        };

        const incomeNodes = processList(incomeMap, 'IN');
        const expenseNodes = processList(expenseMap, 'OUT');

        return {
            nodes: { income: incomeNodes, expense: expenseNodes },
            totalFlow: Math.max(
                incomeNodes.reduce((s, n) => s + n.value, 0),
                expenseNodes.reduce((s, n) => s + n.value, 0)
            )
        };
    }, [transactions]);

    if (totalFlow === 0) {
        return (
            <div className="h-[400px] flex flex-col items-center justify-center border-2 border-dashed border-white/5 rounded-[40px] bg-surface/50">
                <div className="text-4xl mb-4 opacity-20">🌌</div>
                <p className="text-text-tertiary font-bold uppercase tracking-widest text-sm">Waiting for financial signal...</p>
            </div>
        );
    }

    // --- 2. Geometry Engine ---
    const CANVAS_HEIGHT = 500;
    const CANVAS_WIDTH = 1000; // Abstract units
    const CX = CANVAS_WIDTH / 2;
    const CY = CANVAS_HEIGHT / 2;

    // Calculate Y positions to distribute evenly
    const getNodeY = (index: number, total: number) => {
        const availableHeight = CANVAS_HEIGHT * 0.8; // Use 80% height
        const startY = (CANVAS_HEIGHT - availableHeight) / 2;
        const step = availableHeight / Math.max(total - 1, 1);
        return total === 1 ? CY : startY + (index * step);
    };

    return (
        <section className="card-premium p-8 md:p-10 rounded-[48px] overflow-hidden relative">
            {/* Header */}
            <div className="flex justify-between items-center mb-10 relative z-10">
                <div>
                    <h2 className="text-2xl font-black text-text-primary tracking-tight">CAPITAL COSMOLOGY</h2>
                    <p className="text-text-secondary text-xs uppercase tracking-[0.1em] font-bold mt-2">
                        Real-time Transactional Gravity Map
                    </p>
                </div>
                <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-surface-highlight border border-white/5 rounded-full">
                    <div className="w-2 h-2 rounded-full bg-brand-emerald animate-pulse" />
                    <span className="text-[10px] font-black text-text-secondary tracking-widest uppercase">Live System</span>
                </div>
            </div>

            {/* Canvas */}
            <div className="relative w-full aspect-[2/1] min-h-[400px]">
                <svg
                    viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
                    className="w-full h-full drop-shadow-2xl"
                    style={{ overflow: 'visible' }}
                >
                    <defs>
                        {/* Stream Gradients */}
                        <linearGradient id="streamIn" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
                            <stop offset="50%" stopColor="#10b981" stopOpacity="0.6" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.8" />
                        </linearGradient>
                        <linearGradient id="streamOut" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.8" />
                            <stop offset="50%" stopColor="#f43f5e" stopOpacity="0.6" />
                            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                        </linearGradient>
                        <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                        </filter>
                    </defs>

                    {/* --- Streams (Connections) --- */}
                    {/* Income Flows (Left -> Center) */}
                    {nodes.income.map((node, i) => {
                        const x = 120; // Increased padding from 50
                        const y = getNodeY(i, nodes.income.length);
                        // Cubic Bezier: Start, Control1, Control2, End
                        const path = `M ${x} ${y} C ${CX * 0.4} ${y}, ${CX * 0.6} ${CY}, ${CX} ${CY}`;
                        const isHovered = hoveredNode === node.id;
                        const opacity = hoveredNode ? (isHovered ? 1 : 0.1) : 0.6;
                        const thickness = Math.max(2, node.normalized * 15);

                        return (
                            <g key={node.id} onMouseEnter={() => setHoveredNode(node.id)} onMouseLeave={() => setHoveredNode(null)}>
                                {/* Glow Path */}
                                <path d={path} fill="none" stroke="#10b981" strokeWidth={thickness + 4} strokeOpacity={isHovered ? 0.2 : 0} />
                                {/* Main Stream */}
                                <path
                                    d={path}
                                    fill="none"
                                    stroke="url(#streamIn)"
                                    strokeWidth={thickness}
                                    strokeLinecap="round"
                                    style={{ transition: 'all 0.4s ease', opacity }}
                                />
                                {/* Particle Animation */}
                                <circle r={Math.max(2, thickness / 2)} fill="#fff" filter="url(#glow)">
                                    <animateMotion dur={`${3 + (i % 3)}s`} repeatCount="indefinite" path={path} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
                                </circle>
                            </g>
                        );
                    })}

                    {/* Expense Flows (Center -> Right) */}
                    {nodes.expense.map((node, i) => {
                        const x = CANVAS_WIDTH - 120; // Increased padding (was 50)
                        const y = getNodeY(i, nodes.expense.length);
                        const path = `M ${CX} ${CY} C ${CX + (CX * 0.4)} ${CY}, ${CANVAS_WIDTH - (CX * 0.6)} ${y}, ${x} ${y}`;
                        const isHovered = hoveredNode === node.id;
                        const opacity = hoveredNode ? (isHovered ? 1 : 0.1) : 0.6;
                        const thickness = Math.max(2, node.normalized * 15);

                        return (
                            <g key={node.id} onMouseEnter={() => setHoveredNode(node.id)} onMouseLeave={() => setHoveredNode(null)}>
                                <path d={path} fill="none" stroke="#f43f5e" strokeWidth={thickness + 4} strokeOpacity={isHovered ? 0.2 : 0} />
                                <path
                                    d={path}
                                    fill="none"
                                    stroke="url(#streamOut)"
                                    strokeWidth={thickness}
                                    strokeLinecap="round"
                                    style={{ transition: 'all 0.4s ease', opacity }}
                                />
                                <circle r={Math.max(2, thickness / 2)} fill="#fff" filter="url(#glow)">
                                    <animateMotion dur={`${3 + (i % 3)}s`} repeatCount="indefinite" path={path} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
                                </circle>
                            </g>
                        );
                    })}


                    {/* --- Nodes (Labels) --- */}
                    {/* The Core (Business Vault) */}
                    <g transform={`translate(${CX}, ${CY})`}>
                        {/* Pulsing rings */}
                        <circle r="40" fill="#3b82f6" fillOpacity="0.1">
                            <animate attributeName="r" values="40;50;40" dur="4s" repeatCount="indefinite" />
                            <animate attributeName="stroke-opacity" values="0.2;0;0.2" dur="4s" repeatCount="indefinite" />
                        </circle>
                        <circle r="25" fill="#3b82f6" fillOpacity="0.2" />
                        <circle r="10" fill="#fff" filter="url(#glow)" />
                        <text y="70" textAnchor="middle" className="fill-brand-primary font-black uppercase tracking-[0.2em] text-[12px]">The Vault</text>
                    </g>

                    {/* Left Nodes (Income) */}
                    {nodes.income.map((node, i) => {
                        const x = 120;
                        const y = getNodeY(i, nodes.income.length);
                        return (
                            <g
                                key={node.id}
                                transform={`translate(${x}, ${y})`}
                                className="cursor-pointer group"
                                onMouseEnter={() => setHoveredNode(node.id)}
                                onMouseLeave={() => setHoveredNode(null)}
                            >
                                <circle r="6" fill="#10b981" filter="url(#glow)" className="transition-all duration-300 group-hover:r-8" />
                                <text x="-20" y="4" textAnchor="end" className="fill-text-secondary font-bold text-[10px] uppercase tracking-wider transition-all duration-300 group-hover:fill-emerald-400 group-hover:text-sm">
                                    {truncateName(node.name)}
                                    <title>{node.name}</title>
                                </text>
                                <text x="-20" y="18" textAnchor="end" className="fill-text-tertiary font-medium text-[10px]">
                                    ₹{node.value.toLocaleString()}
                                </text>
                            </g>
                        );
                    })}

                    {/* Right Nodes (Expense) */}
                    {nodes.expense.map((node, i) => {
                        const x = CANVAS_WIDTH - 120;
                        const y = getNodeY(i, nodes.expense.length);
                        return (
                            <g
                                key={node.id}
                                transform={`translate(${x}, ${y})`}
                                className="cursor-pointer group"
                                onMouseEnter={() => setHoveredNode(node.id)}
                                onMouseLeave={() => setHoveredNode(null)}
                            >
                                <circle r="6" fill="#f43f5e" filter="url(#glow)" className="transition-all duration-300 group-hover:r-8" />
                                <text x="20" y="4" textAnchor="start" className="fill-text-secondary font-bold text-[10px] uppercase tracking-wider transition-all duration-300 group-hover:fill-rose-400 group-hover:text-sm">
                                    {truncateName(node.name)}
                                    <title>{node.name}</title>
                                </text>
                                <text x="20" y="18" textAnchor="start" className="fill-text-tertiary font-medium text-[10px]">
                                    ₹{node.value.toLocaleString()}
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </div>
        </section>
    );
}
