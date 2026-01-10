import { LogoutButton } from "@/components/Logout";

export default function AppLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <aside className="w-56 bg-slate-800 border-r border-slate-700 p-4 flex flex-col">
                <h2 className="font-bold text-lg mb-6">CashFlow</h2>

                <nav className="space-y-3 flex-1">
                    <a href="/dashboard" className="block hover:text-blue-400">Dashboard</a>
                    <a href="/transactions" className="block hover:text-blue-400">Transactions</a>
                    <a href="/parties" className="block hover:text-blue-400">Parties</a>
                    <a href="/reports" className="block hover:text-blue-400">Reports</a>
                    <a href="/settings" className="block hover:text-blue-400">Settings</a>
                </nav>
            </aside>

            <main className="flex-1 bg-slate-900 p-4 relative">
                <LogoutButton />
                {children}
            </main>
        </>
    );
}
