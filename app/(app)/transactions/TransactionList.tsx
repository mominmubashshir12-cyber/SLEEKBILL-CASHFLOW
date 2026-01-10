"use client";

import { useState } from "react";
import { deleteTransaction, updateTransaction } from "@/app/actions/transactions";
import { useAuth } from "@/app/context/AuthContext";

export default function TransactionList({ data, txTypes, isClosed }: { data: any[]; txTypes: any[]; isClosed: boolean }) {
    const [editId, setEditId] = useState<number | null>(null);
    const { user } = useAuth();

    // Safety check - though parent page is protected, this list might be rendered while user loads
    // But AuthGuard prevents that? Yes.
    // However, for strict typing:
    const userId = user ? Number(user.id) : 0;

    return (
        <div className="space-y-2">
            {data.map((t) => (
                <div key={t.id} className="bg-slate-800 p-3 rounded">
                    {editId === t.id ? (
                        <form
                            className="grid grid-cols-4 gap-2"
                            action={async (fd) => {
                                try {
                                    const res = await updateTransaction(t.id, userId, {
                                        date: new Date(fd.get("date") as string),
                                        amount: Number(fd.get("amount")),
                                        txTypeId: Number(fd.get("txTypeId")),
                                        note: String(fd.get("note") || ""),
                                    });
                                    if (res?.error) {
                                        alert(res.error);
                                    } else {
                                        setEditId(null);
                                        location.reload();
                                    }
                                } catch (e: any) {
                                    alert(e.message || "Day is closed");
                                }
                            }}
                        >
                            <input name="date" type="date" defaultValue={t.date.split("T")[0]} className="bg-slate-700 p-1 rounded" />
                            <input name="amount" type="number" defaultValue={t.amount} className="bg-slate-700 p-1 rounded" />
                            <select name="txTypeId" defaultValue={t.txTypeId} className="bg-slate-700 p-1 rounded">
                                {txTypes.map((type) => (
                                    <option key={type.id} value={type.id}>
                                        {type.name}
                                    </option>
                                ))}
                            </select>
                            <input name="note" defaultValue={t.note || ""} className="bg-slate-700 p-1 rounded" />

                            <button className="bg-green-600 rounded col-span-2">Save</button>
                            <button
                                type="button"
                                className="bg-slate-600 rounded col-span-2"
                                onClick={() => setEditId(null)}
                            >
                                Cancel
                            </button>
                        </form>
                    ) : (
                        <div className="flex justify-between items-center">
                            <div>
                                ₹{t.amount} — {t.txType?.name}
                                {t.category && (
                                    <span className="text-slate-400 ml-2">({t.category.name})</span>
                                )}
                                {t.user && <span className="text-slate-500 ml-2 text-sm italic">({t.user.username})</span>}
                                <div className="text-slate-400 text-sm">
                                    Bal: ₹{t.runningBalance}
                                </div>
                            </div>

                            <div className="space-x-3 text-sm">
                                <button
                                    disabled={isClosed}
                                    className={isClosed ? "opacity-40 cursor-not-allowed text-blue-400" : "text-blue-400"}
                                    onClick={() => setEditId(t.id)}
                                >
                                    Edit
                                </button>

                                <form
                                    action={async () => {
                                        try {
                                            const res = await deleteTransaction(t.id, userId);
                                            if (res?.error) {
                                                alert(res.error);
                                            } else {
                                                location.reload();
                                            }
                                        } catch (e: any) {
                                            alert(e.message || "Day is closed");
                                        }
                                    }}
                                    className="inline"
                                >
                                    <button
                                        disabled={isClosed}
                                        className={isClosed ? "opacity-40 cursor-not-allowed text-red-400" : "text-red-400"}
                                    >
                                        Delete
                                    </button>
                                </form>
                            </div>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
