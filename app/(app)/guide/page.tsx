"use client";

import { useState, useMemo } from "react";
import {
    Search, BookOpen, Rocket, LayoutDashboard, ArrowRightLeft,
    FileText, BarChart3, ShieldCheck, ChevronRight, Database
} from "lucide-react";

// --- Guide Content Data ---
const GUIDE_DATA = [
    {
        id: "getting-started",
        category: "Start",
        title: "Getting Started",
        icon: Rocket,
        description: "Installation, First Run, and Initial Setup.",
        content: [
            { title: "Installation", text: "Run the MSI installer you downloaded. Launch 'Horizon Cashflow Manager' from your desktop." },
            { title: "First Run", text: "New installations launch a Setup Wizard. Create an Admin Account and set a Security Question for recovery." },
            { title: "Existing Users", text: "Simply log in with your credentials. Data is preserved across updates." }
        ]
    },
    {
        id: "dashboard",
        category: "Core",
        title: "Dashboard",
        icon: LayoutDashboard,
        description: "Your financial command center.",
        content: [
            { title: "Quick Stats", text: "View real-time Cash in Hand, Total Income, and Expenses at the top." },
            { title: "Visual Charts", text: "Track monthly trends and category-wise spending patterns." },
            { title: "Recent Activity", text: "See your latest 5 transactions for quick reference." }
        ]
    },
    {
        id: "transactions",
        category: "Core",
        title: "Transactions",
        icon: ArrowRightLeft,
        description: "Recording income and expenses.",
        content: [
            { title: "New Transaction", text: "Click '+ New Transaction'. Select Date, Type (Income/Expense), Category, and Party." },
            { title: "Edit/Delete", text: "Click the pencil or trash icon on any row to modify records." },
            { title: "Ledger Logic", text: "Transactions affect your 'Cash in Hand' immediately. Green is money in, Red is money out." }
        ]
    },
    {
        id: "quotations",
        category: "Pro",
        title: "Quotations",
        icon: FileText,
        description: "Create professional business proposals.",
        content: [
            { title: "Creating a Quote", text: "Go to Quotations > New. Enter Customer Name, Taxes, and Margin." },
            { title: "Smart Sourcing", text: "Use the 'Sparkles' icon on line items to compare multiple dealer rates and auto-pick the best margin." },
            { title: "PDF Export", text: "Generate a clean, branded PDF to send directly to clients." }
        ]
    },
    {
        id: "management",
        category: "Admin",
        title: "Management",
        icon: Database,
        description: "Categories, Parties, and Bulk data.",
        content: [
            { title: "Taxonomies", text: "Manage Income/Expense Categories and Parties (Vendors/Customers) from Settings." },
            { title: "Smart Reassign", text: "Deleting a category safely reassigns its transactions so you never lose data." },
            { title: "Bulk Import", text: "Upload bank CSVs to import hundreds of transactions at once." }
        ]
    },
    {
        id: "reports",
        category: "Core",
        title: "Reports",
        icon: BarChart3,
        description: "Generate statements and analysis.",
        content: [
            { title: "Transaction History", text: "Filter list by date range and type." },
            { title: "Profit & Loss", text: "View a summarized statement of financial health." },
            { title: "Exports", text: "Download reports as PDF for printing or CSV for Excel analysis." }
        ]
    },
    {
        id: "security",
        category: "Admin",
        title: "Security & Users",
        icon: ShieldCheck,
        description: "Roles, Permissions, and Recovery.",
        content: [
            { title: "User Roles", text: "ADMIN has full access. USER is restricted from Settings and User Management." },
            { title: "Password Recovery", text: "Use the 'Forgot Password' link and answer your Security Question to reset access." },
            { title: "Data Backup", text: "Regularly download a .sqlite backup from Settings > Data." }
        ]
    }
];

export default function GuidePage() {
    const [search, setSearch] = useState("");
    const [activeCategory, setActiveCategory] = useState("All");
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const filteredGuides = useMemo(() => {
        return GUIDE_DATA.filter(guide => {
            const matchesSearch =
                guide.title.toLowerCase().includes(search.toLowerCase()) ||
                guide.description.toLowerCase().includes(search.toLowerCase()) ||
                guide.content.some(c => c.text.toLowerCase().includes(search.toLowerCase()));
            const matchesCategory = activeCategory === "All" || guide.category === activeCategory;
            return matchesSearch && matchesCategory;
        });
    }, [search, activeCategory]);

    const categories = ["All", "Start", "Core", "Pro", "Admin"];

    return (
        <div className="space-y-8 max-w-6xl mx-auto pb-20">
            {/* Hero Section */}
            <div className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-brand-primary to-brand-secondary p-8 md:p-12 text-white shadow-xl">
                <div className="relative z-10 max-w-2xl">
                    <div className="flex items-center gap-3 mb-4 opacity-80">
                        <BookOpen size={20} />
                        <span className="text-sm font-medium tracking-wider uppercase">Horizon Compass</span>
                    </div>
                    <h1 className="text-3xl md:text-5xl font-bold mb-4">
                        How can we help you thrive?
                    </h1>
                    <p className="text-white/80 text-lg mb-8">
                        Explore guides, tips, and tricks to master your cashflow.
                    </p>

                    <div className="relative max-w-lg">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary" size={20} />
                        <input
                            type="text"
                            className="w-full bg-white text-text-primary pl-12 pr-4 py-4 rounded-xl shadow-lg focus:outline-none focus:ring-2 focus:ring-white/50"
                            placeholder="Search for 'invoices', 'backup', 'gst'..."
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                        />
                    </div>
                </div>
                {/* Decorative Circles */}
                <div className="absolute top-0 right-0 -mt-20 -mr-20 w-80 h-80 bg-white/10 rounded-full blur-3xl"></div>
                <div className="absolute bottom-0 right-1/4 w-40 h-40 bg-black/10 rounded-full blur-2xl"></div>
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2">
                {categories.map(cat => (
                    <button
                        key={cat}
                        onClick={() => setActiveCategory(cat)}
                        className={`px-6 py-2 rounded-full text-sm font-bold transition-all whitespace-nowrap ${activeCategory === cat
                            ? "bg-brand-primary text-white shadow-md"
                            : "bg-surface-base text-text-tertiary hover:bg-surface-hover hover:text-text-primary"
                            }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* Guide Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredGuides.map(guide => (
                    <div
                        key={guide.id}
                        onClick={() => setExpandedId(expandedId === guide.id ? null : guide.id)}
                        className={`
                            card-base overflow-hidden cursor-pointer transition-all duration-300 border-l-4
                            ${expandedId === guide.id ? "border-brand-primary ring-2 ring-brand-primary/20 scale-[1.02]" : "border-transparent hover:border-brand-primary/50 hover:shadow-lg"}
                        `}
                    >
                        <div className="p-6">
                            <div className="flex justify-between items-start mb-4">
                                <div className={`p-3 rounded-xl bg-surface-highlight text-brand-primary`}>
                                    <guide.icon size={24} />
                                </div>
                                <span className={`
                                    text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wide
                                    ${guide.category === 'Admin' ? 'bg-red-100 text-red-600' : 'bg-surface-highlight text-text-tertiary'}
                                `}>
                                    {guide.category}
                                </span>
                            </div>
                            <h3 className="text-xl font-bold text-text-primary mb-2">{guide.title}</h3>
                            <p className="text-text-tertiary text-sm leading-relaxed mb-4">
                                {guide.description}
                            </p>

                            {/* Expanded Content */}
                            <div className={`
                                space-y-4 overflow-hidden transition-all duration-500 ease-in-out
                                ${expandedId === guide.id ? "max-h-[500px] opacity-100 pt-4 border-t border-border-base" : "max-h-0 opacity-0"}
                            `}>
                                {guide.content.map((item, idx) => (
                                    <div key={idx} className="bg-surface-highlight/30 mx-[-0.5rem] p-3 rounded-lg">
                                        <h4 className="font-bold text-brand-secondary text-sm mb-1">{item.title}</h4>
                                        <p className="text-text-tertiary text-xs">{item.text}</p>
                                    </div>
                                ))}
                            </div>

                            <div className={`flex items-center gap-1 text-brand-primary text-xs font-bold mt-2 transition-opacity ${expandedId === guide.id ? "opacity-0 h-0" : "opacity-100"}`}>
                                Read More <ChevronRight size={14} />
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {filteredGuides.length === 0 && (
                <div className="text-center py-20 text-text-tertiary">
                    <Search size={48} className="mx-auto mb-4 opacity-20" />
                    <h3 className="text-lg font-bold">No guides found</h3>
                    <p>Try searching for something else or browse categories.</p>
                </div>
            )}
        </div>
    );
}
