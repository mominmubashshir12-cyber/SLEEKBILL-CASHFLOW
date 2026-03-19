"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import ThemeToggle from "./ThemeToggle";
import QuitButton from "./QuitButton";
import FirmSwitcher from "./FirmSwitcher";
import { LayoutDashboard, ReceiptText, Users, BarChart3, Settings, Sparkles, BookOpen, LogOut, UserCog, ChevronDown, Camera, Package, FileText, ShoppingCart, Building2, Upload, ClipboardList, Truck, FileMinus, FilePlus, CreditCard, IndianRupee, Shield, FileOutput, Workflow } from "lucide-react";

export default function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const [user, setUser] = useState<any>(null);
    const [showUserMenu, setShowUserMenu] = useState(false);

    useEffect(() => {
        const userStr = localStorage.getItem("user");
        if (userStr) setUser(JSON.parse(userStr));
    }, []);

    const sections = [
        {
            items: [
                { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
                { name: "Money Flow", href: "/transactions", icon: Workflow },
            ]
        },
        {
            label: "BUSINESS",
            items: [
                { name: "Clients", href: "/clients", icon: Building2 },
                { name: "Items", href: "/items", icon: Package },
            ]
        },
        {
            label: "SALES",
            items: [
                { name: "Invoices", href: "/invoices", icon: FileText },
                { name: "Quotes", href: "/quotes", icon: ClipboardList },
                { name: "Challans", href: "/delivery-challans", icon: Truck },
                { name: "Credit Notes", href: "/credit-notes", icon: FileMinus },
            ]
        },
        {
            label: "PURCHASES",
            items: [
                { name: "Purchase Bills", href: "/purchase-bills", icon: ShoppingCart },
                { name: "Debit Notes", href: "/debit-notes", icon: FilePlus },
            ]
        },

        {
            label: "TOOLS",
            items: [
                { name: "Scan Receipt", href: "/ocr-scan", icon: Camera },
                { name: "Reports", href: "/reports", icon: BarChart3 },
                { name: "Insights", href: "/insights", icon: Sparkles },
                { name: "Import Data", href: "/import", icon: Upload },
                { name: "Guide", href: "/guide", icon: BookOpen },
                { name: "Settings", href: "/settings", icon: Settings },
            ]
        },
    ];

    const handleLogout = () => {
        localStorage.removeItem("user");
        router.replace("/login");
    };

    const handleSwitchUser = () => {
        router.push("/login");
    };

    // Get user initials for avatar
    const getUserInitials = () => {
        if (!user?.username) return "U";
        return user.username.substring(0, 2).toUpperCase();
    };

    // Get role badge color
    const getRoleBadgeColor = () => {
        if (user?.role === "admin") return "bg-purple-500/20 text-purple-400 border-purple-500/30";
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    };

    return (
        <aside className="w-72 bg-app-bg border-r border-border-base flex flex-col h-full overflow-hidden transition-all duration-300 z-50">
            {/* Brand Header */}
            <div className="p-8 pb-4 flex-shrink-0">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-brand-primary rounded-xl flex items-center justify-center shadow-lg shadow-brand-primary/20">
                        <span className="text-white font-black text-xl">H</span>
                    </div>
                    <h2 className="font-black text-2xl text-text-primary tracking-tighter">Horizon</h2>
                </div>
            </div>

            {/* Firm Switcher */}
            <div className="px-4 pb-4 flex-shrink-0">
                <FirmSwitcher />
            </div>

            {/* User Profile Section */}
            <div className="px-4 pb-4 flex-shrink-0">
                <div className="relative">
                    <button
                        onClick={() => setShowUserMenu(!showUserMenu)}
                        className="w-full p-4 rounded-2xl bg-gradient-to-br from-brand-primary/10 to-brand-primary/5 border border-brand-primary/20 hover:border-brand-primary/40 transition-all group"
                    >
                        <div className="flex items-center gap-3">
                            {/* Avatar */}
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-brand-primary to-brand-primary/80 flex items-center justify-center shadow-lg shadow-brand-primary/20 ring-2 ring-brand-primary/30">
                                <span className="text-white font-black text-lg">{getUserInitials()}</span>
                            </div>

                            {/* User Info */}
                            <div className="flex-1 text-left overflow-hidden">
                                <div className="font-bold text-text-primary text-sm truncate">
                                    {user?.username || "User"}
                                </div>
                                <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border mt-1 ${getRoleBadgeColor()}`}>
                                    <div className="w-1 h-1 rounded-full bg-current animate-pulse flex-shrink-0" />
                                    <span className="truncate">{user?.role || "user"}</span>
                                </div>
                            </div>

                            {/* Dropdown Arrow */}
                            <ChevronDown className={`w-4 h-4 text-text-tertiary transition-transform flex-shrink-0 ${showUserMenu ? "rotate-180" : ""}`} />
                        </div>
                    </button>

                    {/* User Menu Dropdown */}
                    {showUserMenu && (
                        <div className="absolute top-full left-0 right-0 mt-2 p-2 rounded-xl bg-surface border border-border-base shadow-xl z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                            <button
                                onClick={handleSwitchUser}
                                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-text-secondary hover:text-text-primary hover:bg-surface-highlight transition-all group"
                            >
                                <UserCog className="w-4 h-4 text-text-tertiary group-hover:text-brand-primary transition-colors" />
                                <span>Switch User</span>
                            </button>
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all group"
                            >
                                <LogOut className="w-4 h-4" />
                                <span>Logout</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Navigation */}
            <nav className="px-4 flex-1 overflow-y-auto custom-scrollbar space-y-4 pb-4">
                {sections.map((section, si) => (
                    <div key={si} className="space-y-1">
                        {section.label && (
                            <div className="px-4 pt-1 pb-1">
                                <span className="text-[10px] font-semibold tracking-widest text-text-tertiary uppercase">
                                    {section.label}
                                </span>
                            </div>
                        )}
                        {section.items.map((item) => {
                            if (!item.href || !item.name || !item.icon) return null;

                            const isActive = pathname?.startsWith(item.href) || false;
                            const Icon = item.icon;

                            return (
                                <a
                                    key={item.href}
                                    href={item.href}
                                    className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl text-sm font-semibold transition-all group ${isActive
                                        ? "bg-brand-primary/10 text-brand-primary shadow-sm"
                                        : "text-text-secondary hover:text-text-primary hover:bg-surface-highlight"
                                        }`}
                                >
                                    <Icon className={`w-5 h-5 flex-shrink-0 transition-colors ${isActive ? "text-brand-primary" : "text-text-tertiary group-hover:text-text-secondary"}`} />
                                    <span className="flex-1 truncate">{item.name}</span>
                                    {isActive && <div className="w-1.5 h-1.5 rounded-full bg-brand-primary shadow-glow flex-shrink-0" />}
                                </a>
                            );
                        })}
                    </div>
                ))}
            </nav>

            {/* System Controls */}
            <div className="p-6 mx-4 mb-6 rounded-3xl bg-surface border border-border-base space-y-4 flex-shrink-0">
                <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-black tracking-widest text-text-tertiary">Theme</span>
                    <ThemeToggle />
                </div>
                <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-black tracking-widest text-text-tertiary">System</span>
                    <QuitButton />
                </div>
            </div>
        </aside>
    );
}
