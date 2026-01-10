import { listTransactions } from "@/app/actions/transactions";
import { prisma } from "@/lib/db";
import { calculateRunningBalances } from "@/lib/balance";
import TransactionList from "./TransactionList";
import TransactionForm from "./TransactionForm";
import { getTodayLedger } from "@/app/actions/dayLedger";

export default async function TransactionsPage() {
    const ledger = await getTodayLedger();
    const isLedgerOpen = !!ledger && !ledger.isClosed;

    const raw = await listTransactions();
    const meta = await prisma.appMeta.findUnique({ where: { id: 1 } });
    const opening = meta?.openingBalance ?? 0;
    const categories = await prisma.category.findMany();
    const txTypes = await prisma.txType.findMany({
        orderBy: { name: "asc" },
    });
    const persons = await prisma.person.findMany({
        orderBy: { name: "asc" },
    });

    const data = calculateRunningBalances(opening, raw);

    // Serialize dates for Client Component
    const serializedData = data.map(t => ({
        ...t,
        date: t.date.toISOString(), // Convert Date to ISO string
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
    }));

    return (
        <div className="h-full flex flex-col">
            <h1 className="text-2xl font-bold mb-4">Transactions</h1>

            {!isLedgerOpen && (
                <div className="bg-red-900/40 border border-red-500 p-4 rounded mb-4">
                    <p className="text-red-300 font-semibold">
                        Day not opened. Enter opening balance in Dashboard.
                    </p>
                </div>
            )}

            <div className="flex gap-4 h-full overflow-hidden">
                {/* Form Section */}
                <div className="w-1/3 bg-slate-800 p-4 rounded-lg overflow-y-auto">
                    {isLedgerOpen ? (
                        <TransactionForm
                            txTypes={txTypes}
                            persons={persons}
                            categories={categories}
                        />
                    ) : (
                        <div className="text-red-400 mt-4">
                            Day is closed. No transactions allowed.
                        </div>
                    )}
                </div>

                {/* Transaction List */}
                <div className="flex-1 overflow-y-auto">
                    <TransactionList data={serializedData} txTypes={txTypes} isClosed={!isLedgerOpen} />
                </div>
            </div>
        </div>
    );
}
