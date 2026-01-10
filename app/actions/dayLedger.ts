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
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(today.getDate() + 1);

        const ledger = await getTodayLedger();
        if (!ledger) return null;

        const totalIn = await prisma.transaction.aggregate({
            where: {
                date: { gte: today, lt: tomorrow },
                txType: { direction: "IN" }
            } as any,
            _sum: { amount: true }
        });

        const totalOut = await prisma.transaction.aggregate({
            where: {
                date: { gte: today, lt: tomorrow },
                txType: { direction: "OUT" }
            } as any,
            _sum: { amount: true }
        });

        const inAmt = totalIn._sum.amount || 0;
        const outAmt = totalOut._sum.amount || 0;

        return {
            opening: ledger.opening,
            totalIn: inAmt,
            totalOut: outAmt,
            closingBalance: ledger.opening + inAmt - outAmt,
            isClosed: ledger.isClosed,
            finalClosing: ledger.closing
        };
    } catch (e: any) {
        console.error("Dashboard stats error:", e);
        return null;
    }
}
