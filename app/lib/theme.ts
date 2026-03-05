// Core Card Styles
export const cardClass = "bg-gray-800/50 rounded-2xl border border-gray-700/50 p-6";
export const cardHeaderClass = "text-xs font-semibold tracking-wider text-gray-400 uppercase mb-2";
export const metricClass = "text-3xl font-bold text-white";
export const subMetricClass = "text-sm text-gray-400 mt-1";

// Status Color Mappings
export const statusColors: Record<string, string> = {
    PAID: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    PARTIALLY_PAID: "bg-amber-500/20 text-amber-400 border-amber-500/30",
    UNPAID: "bg-gray-500/20 text-gray-400 border-gray-500/30",
    OVERDUE: "bg-red-500/20 text-red-400 border-red-500/30",
    CANCELLED: "bg-gray-500/20 text-gray-500 border-gray-500/30",
};

// Data Table Styles
export const tableHeaderClass = "text-left px-4 py-3 text-xs font-semibold tracking-wider text-gray-400 uppercase bg-gray-900/50 border-b border-gray-700/50";
export const tableRowClass = "border-b border-gray-700/30 hover:bg-gray-800/80 transition-colors cursor-pointer";
export const tableCellClass = "px-4 py-3 text-sm";

// Shared Gradients & Effects (Matching the existing Command Center feel)
export const premiumCardClass = "bg-gradient-to-br from-gray-800/80 to-gray-900/80 rounded-2xl border border-gray-700/50 p-6 shadow-xl backdrop-blur-xl relative overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-brand-primary/30 hover:shadow-2xl hover:shadow-brand-primary/10";
