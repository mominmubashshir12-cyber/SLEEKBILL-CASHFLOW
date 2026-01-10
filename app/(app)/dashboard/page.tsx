import { prisma } from "@/lib/db";
import { getTodayLedger, getLastClosedLedger, closeToday } from "@/app/actions/dayLedger";
import { getCurrentUser } from "@/app/actions/auth";
import OpenDayCard from "./OpenDayCard";
import CloseDayButton from "./CloseDayButton";
import ReopenDayButton from "./ReopenDayButton";

export default async function DashboardPage() {
    const user = await getCurrentUser();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    // 1. Check if Day is Open
    const ledger = await getTodayLedger();
    console.log("LEDGER:", ledger); // Debug log

    // 2. STRICT BLOCK: If day not open, show Open Day Card
    if (!ledger) {
        const last = await getLastClosedLedger();
        return <OpenDayCard lastBalance={last?.closing ?? 0} />;
    }

    // 3. Determine ACTUAL Opening to use for stats (ledger exists here)
    const activeOpening = ledger.opening;

    // 4. Calculate stats for TODAY
    const todayTx = await prisma.transaction.findMany({
        where: { date: { gte: today, lt: tomorrow } },
        include: { txType: true } as any,
    });

    let totalIn = 0;
    let totalOut = 0;

    for (const t of todayTx as any[]) {
        if (t.txType?.direction === "IN") totalIn += t.amount;
        else totalOut += t.amount;
    }

    // STRICT: Closing balance comes from Ledger, not from ad-hoc math
    // But since it might lag if no mutation happened (unlikely with recalc hook), 
    // we trust ledger.closing. 
    // If null (shouldn't be, defined in DB default/create), fallback to calc? 
    // No, create sets it.
    const closingBalance = ledger.closing ?? activeOpening;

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
                    <div className="text-xl font-bold">₹{closingBalance}</div>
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
