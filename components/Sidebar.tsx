"use client";

import { usePathname } from "next/navigation";

export default function Sidebar() {
    const pathname = usePathname();

    return (
        <aside className="w-56 bg-slate-800 border-r border-slate-700 p-4 flex flex-col">
            <h2 className="font-bold text-lg mb-6">CashFlow</h2>

            <nav className="space-y-3 flex-1">
                <a href="/dashboard" className={`block hover:text-blue-400 ${pathname.startsWith("/dashboard") ? "text-blue-400" : ""}`}>Dashboard</a>
                <a href="/transactions" className={`block hover:text-blue-400 ${pathname.startsWith("/transactions") ? "text-blue-400" : ""}`}>Transactions</a>
                <a href="/parties" className={`block hover:text-blue-400 ${pathname.startsWith("/parties") ? "text-blue-400" : ""}`}>Parties</a>
                <a href="/reports" className={`block hover:text-blue-400 ${pathname.startsWith("/reports") ? "text-blue-400" : ""}`}>Reports</a>
                <a href="/settings" className={`block hover:text-blue-400 ${pathname.startsWith("/settings") ? "text-blue-400" : ""}`}>Settings</a>
            </nav>
        </aside>
    );
}
