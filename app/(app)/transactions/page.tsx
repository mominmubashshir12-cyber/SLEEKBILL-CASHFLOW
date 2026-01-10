"use client";

import { useState, useEffect } from "react";
import {
    listTransactions,
    listCategories,
    listTxTypes,
    getAppMeta,
    listPersons
} from "@/app/actions/transactions";
import { getTodayLedger } from "@/app/actions/dayLedger";
import { calculateRunningBalances } from "@/lib/balance";
import TransactionList from "./TransactionList";
import TransactionForm from "./TransactionForm";
import RequireAuth from "@/components/RequireAuth";

export default function TransactionsPage() {
    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [txTypes, setTxTypes] = useState<any[]>([]);
    const [persons, setPersons] = useState<any[]>([]);
    const [isLedgerOpen, setIsLedgerOpen] = useState(false);
    const [openingBalance, setOpeningBalance] = useState(0);

    useEffect(() => {
        async function load() {
            setLoading(true);
            try {
                const [
                    ledger,
                    rawTx,
                    meta,
                    cats,
                    types,
                    pers
                ] = await Promise.all([
                    getTodayLedger(),
                    listTransactions(),
                    getAppMeta(),
                    listCategories(),
                    listTxTypes(),
                    listPersons()
                ]);

                setIsLedgerOpen(!!ledger && !ledger.isClosed);
                setOpeningBalance(meta?.openingBalance ?? 0);
                setCategories(cats);
                setTxTypes(types);
                setPersons(pers);

                const data = calculateRunningBalances(meta?.openingBalance ?? 0, rawTx);
                // Serialize dates
                const serialized = data.map(t => ({
                    ...t,
                    date: t.date.toISOString(),
                    createdAt: t.createdAt.toISOString(),
                    updatedAt: t.updatedAt.toISOString(),
                }));
                setTransactions(serialized);
            } catch (e) {
                console.error("Failed to load transactions", e);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    if (loading) return <div className="p-4 text-slate-400">Loading transactions...</div>;

    return (
        <RequireAuth>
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
                        <TransactionList
                            data={transactions}
                            txTypes={txTypes}
                            isClosed={!isLedgerOpen}
                        />
                    </div>
                </div>
            </div>
        </RequireAuth>
    );
}
