"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { listPersonsWithLedger } from "@/app/actions/person";
import RequireAuth from "@/components/RequireAuth";

export default function PartiesPage() {
    const [persons, setPersons] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                const res = await listPersonsWithLedger();
                setPersons(res);
            } catch (e) {
                console.error("Failed to load parties", e);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    return (
        <RequireAuth>
            <div className="max-w-2xl">
                <h1 className="text-2xl font-bold mb-4">Parties</h1>

                {loading ? (
                    <p className="text-slate-400">Loading parties...</p>
                ) : persons.length === 0 ? (
                    <p className="text-slate-400">No parties yet.</p>
                ) : (
                    <div className="space-y-2">
                        {persons.map((p) => (
                            <Link
                                key={p.id}
                                href={`/parties/${p.id}`}
                                className="block bg-slate-800 p-3 rounded hover:bg-slate-700"
                            >
                                <div className="flex justify-between">
                                    <span>{p.name}</span>
                                    <span
                                        className={
                                            p.balance >= 0 ? "text-green-400" : "text-red-400"
                                        }
                                    >
                                        ₹{p.balance}
                                    </span>
                                </div>
                                <div className="text-xs text-slate-400">
                                    In: ₹{p.totalIn} | Out: ₹{p.totalOut}
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </RequireAuth>
    );
}
