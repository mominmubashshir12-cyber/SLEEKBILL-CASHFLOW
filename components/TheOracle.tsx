"use client";

import React from 'react';
import { Sparkles } from 'lucide-react';

export default function TheOracle() {
    return (
        <div className="glass p-6 rounded-3xl relative overflow-hidden group max-w-sm">
            {/* Animated Gradient Background */}
            <div className="absolute inset-0 bg-gradient-to-br from-brand-primary/10 to-brand-secondary/10 opacity-50 group-hover:opacity-80 transition-opacity duration-500" />

            <div className="relative z-10">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 bg-brand-primary/20 rounded-xl">
                        <Sparkles className="w-5 h-5 text-brand-primary animate-pulse" />
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight">The Oracle</h3>
                </div>

                <p className="text-sm text-text-secondary mb-4 leading-relaxed font-medium">
                    "Your cash flow is steady, but watch out for upcoming rent on the 1st."
                </p>

                <div className="flex items-center gap-2">
                    <div className="h-1.5 w-1.5 rounded-full bg-brand-emerald animate-ping" />
                    <span className="text-[10px] uppercase tracking-widest text-text-tertiary font-bold">
                        AI Predictions Active
                    </span>
                </div>
            </div>
        </div>
    );
}
