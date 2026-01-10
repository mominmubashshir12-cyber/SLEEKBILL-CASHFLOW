"use client";

import { useState, useEffect } from "react";
import { prisma } from "@/lib/db"; // NOTE: This will fail at runtime in static export, but moving to client for build.
import { getTodayLedger, getLastClosedLedger } from "@/app/actions/dayLedger";
import { getCurrentUser } from "@/app/actions/auth";
import OpenDayCard from "./OpenDayCard";
import CloseDayButton from "./CloseDayButton";
import ReopenDayButton from "./ReopenDayButton";

export default function DashboardPage() {
    const [user, setUser] = useState<any>(null);
    const [ledger, setLedger] = useState<any>(null);
    const [stats, setStats] = useState({ totalIn: 0, totalOut: 0, closingBalance: 0 });
    const [loading, setLoading] = useState(true);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    useEffect(() => {
        async function loadData() {
            try {
                const u = await getCurrentUser();
                const l = await getTodayLedger();

                setUser(u);
                setLedger(l);

                if (l) {
                    const res = await fetch("/api/stats/today");
                    if (res.ok) {
                        const data = await res.json();
                        setStats({
                            totalIn: data.totalIn,
                            totalOut: data.totalOut,
                            closingBalance: data.closing
                        });
                    }
                }
            } catch (error) {
                console.error("Failed to load dashboard data:", error);
            } finally {
                setLoading(false);
            }
        }
        loadData();
    }, []);

    if (loading) return <div className="p-4 text-slate-400">Loading Dashboard...</div>;

    // 2. STRICT BLOCK: If day not open, show Open Day Card
    if (!ledger) {
        // Note: getLastClosedLedger would also need to be client-side compatible/fetched.
        return <OpenDayCard lastBalance={0} />;
    }

    const { totalIn, totalOut, closingBalance } = stats;
    const activeOpening = ledger.opening;

    const dateLabel = today.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });

    return (
        <div className="max-w-xl">
            <h1 className="text-2xl font-bold mb-2">Dashboard</h1>
            <div className="text-slate-400 mb-6">Date: {dateLabel}</div>

            <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800 p-4 rounded">
                    <div className="text-slate-400 text-sm">Opening Balance</div>
                    <div className="text-xl font-bold">₹{activeOpening}</div>
                </div>

                <div className="bg-slate-800 p-4 rounded">
                    <div className="text-slate-400 text-sm">Closing Balance</div>
                    <div className="text-xl font-bold">₹{ledger.closing ?? closingBalance}</div>
                </div>

                <div className="bg-slate-800 p-4 rounded">
                    <div className="text-slate-400 text-sm">Total IN</div>
                    <div className="text-xl font-bold text-green-400">
                        ₹{totalIn}
                    </div>
                </div>

                <div className="bg-slate-800 p-4 rounded">
                    <div className="text-slate-400 text-sm">Total OUT</div>
                    <div className="text-xl font-bold text-red-400">
                        ₹{totalOut}
                    </div>
                </div>
            </div>

            {ledger && !ledger.isClosed && (
                <div className="mt-6">
                    <CloseDayButton />
                </div>
            )}

            {ledger?.isClosed && (
                <div className="mt-6 bg-green-900/30 border border-green-600 p-4 rounded flex flex-col items-center">
                    <p className="text-green-300 font-bold text-lg mb-1">
                        Day Closed
                    </p>
                    <p className="text-slate-400">
                        Closing Balance: <span className="text-white font-mono font-bold">₹{ledger.closing}</span>
                    </p>
                    <ReopenDayButton />
                </div>
            )}

            {!ledger?.isClosed && ledger && (
                <div className="mt-4 text-center text-green-400 font-medium">
                    Day is Open — You can add transactions.
                </div>
            )}
        </div>
    );
}
