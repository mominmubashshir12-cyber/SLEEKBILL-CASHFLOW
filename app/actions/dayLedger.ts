"use server";

import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/app/actions/auth";

export async function getTodayLedger() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return prisma.dayLedger.findUnique({
        where: { date: today },
    });
}

export async function getLastClosedLedger() {
    return prisma.dayLedger.findFirst({
        where: { isClosed: true },
        orderBy: { date: "desc" },
    });
}

export async function openToday(openingBalance: number) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const existing = await prisma.dayLedger.findUnique({
            where: { date: today },
        });

        if (existing) return { error: "Day already opened" };

        await prisma.dayLedger.create({
            data: {
                date: today,
                opening: openingBalance,
                closing: openingBalance,
                isClosed: false,
            },
        });
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to open day" };
    }
}

export async function recalcDayBalance(date: Date) {
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);

    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayStart.getDate() + 1);

    const ledger = await prisma.dayLedger.findUnique({
        where: { date: dayStart },
    });

    if (!ledger || ledger.isClosed) return;

    // Cast the entire query object to any to bypass strict type check for signedAmount
    const totals = await prisma.transaction.aggregate({
        where: {
            date: {
                gte: dayStart,
                lt: dayEnd,
            },
        },
        _sum: {
            signedAmount: true
        }
    } as any);

    const net = (totals._sum as any)?.signedAmount ?? 0;
    const closing = ledger.opening + net;

    await prisma.dayLedger.update({
        where: { id: ledger.id },
        data: { closing },
    });
}

export async function closeToday() {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const ledger = await prisma.dayLedger.findUnique({
            where: { date: today },
        });

        if (!ledger) return { error: "Day not opened" };
        if (ledger.isClosed) return { error: "Day already closed" };

        await recalcDayBalance(today);

        const finalLedger = await prisma.dayLedger.findUnique({
            where: { date: today },
        });

        if (!finalLedger) return { error: "Ledger missing during close" };

        const updated = await prisma.dayLedger.update({
            where: { id: finalLedger.id },
            data: {
                isClosed: true,
            },
        });
        return { success: true, data: updated };
    } catch (e: any) {
        return { error: e.message || "Failed to close day" };
    }
}

export async function reopenDay() {
    try {
        const ledger = await getTodayLedger();
        if (!ledger) throw new Error("Ledger not found");

        await prisma.dayLedger.update({
            where: { id: ledger.id },
            data: { isClosed: false },
        });

        return { success: true };
    } catch (e: any) {
        throw new Error(e.message || "Failed to reopen day");
    }
}
export async function getDashboardStats() {
    try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);

        const end = new Date();
        end.setHours(23, 59, 59, 999);

        const ledger = await getTodayLedger();

        // Even if ledger is closed (or null?), we want current transaction totals?
        // Logic: If day is closed, totals shouldn't change, but recalculating is safer.
        // If no ledger exists (day not open), totals are just what's in DB (likely 0 if block works).

        const totalIn = await prisma.transaction.aggregate({
            where: {
                txType: { direction: "IN" },
                date: {
                    gte: start,
                    lte: end,
                },
            } as any,
            _sum: { amount: true },
        });

        const totalOut = await prisma.transaction.aggregate({
            where: {
                txType: { direction: "OUT" },
                date: {
                    gte: start,
                    lte: end,
                },
            } as any,
            _sum: { amount: true },
        });

        const totalInAmt = totalIn._sum.amount || 0;
        const totalOutAmt = totalOut._sum.amount || 0;
        const opening = ledger?.opening || 0;

        return {
            opening,
            totalIn: totalInAmt,
            totalOut: totalOutAmt,
            closingBalance: opening + totalInAmt - totalOutAmt,
            isClosed: ledger?.isClosed ?? false,
            finalClosing: ledger?.closing
        };
    } catch (e: any) {
        console.error("Dashboard stats error:", e);
        return null;
    }
}
