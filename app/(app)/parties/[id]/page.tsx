"use client";

import { useState, useEffect, use } from "react";
import { getPersonDetails } from "@/app/actions/person";
import RequireAuth from "@/components/RequireAuth";

export default function PersonPage({
    params: paramsPromise,
}: {
    params: Promise<{ id: string }>;
}) {
    const params = use(paramsPromise);
    const { id } = params;

    const [person, setPerson] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function load() {
            try {
                const res = await getPersonDetails(Number(id));
                setPerson(res);
            } catch (e) {
                console.error("Failed to load person details", e);
            } finally {
                setLoading(false);
            }
        }
        load();
    }, [id]);

    if (loading) return <div className="p-4 text-slate-400">Loading person details...</div>;
    if (!person) return <div className="p-4">Person not found</div>;

    let balance = 0;

    return (
        <RequireAuth>
            <div className="max-w-2xl">
                <h1 className="text-2xl font-bold mb-4">{person.name}</h1>

                <div className="space-y-2">
                    {person.transactions.map((t: any) => {
                        if (t.txType.direction === "IN") balance += t.amount;
                        else balance -= t.amount;

                        return (
                            <div
                                key={t.id}
                                className="bg-slate-800 p-3 rounded flex justify-between"
                            >
                                <div>
                                    ₹{t.amount} — {t.txType.name}
                                </div>
                                <div className="text-slate-400 text-sm">
                                    Bal: ₹{balance}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </RequireAuth>
    );
}

export async function generateStaticParams() {
    return [];
}
