"use server";

import { prisma } from "@/lib/db";
// import { TxType } from "@prisma/client"; // Removed to avoid runtime error if not generated

import { recalcDayBalance } from "./dayLedger";

// Helper to get or create a Person
async function getOrCreatePerson(name: string) {
    let person = await prisma.person.findUnique({ where: { name } });
    if (!person) {
        person = await prisma.person.create({ data: { name } });
    }
    return person;
}

export async function createTransaction(amount: number, typeId: number, categoryId: number, personId?: number, note?: string, userId?: number) {
    try {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const ledger = await prisma.dayLedger.findUnique({
            where: { date: today },
        });

        if (!ledger || ledger.isClosed) {
            return { error: "Day is closed. Open day before adding transactions." };
        }

        const txType = await prisma.txType.findUnique({ where: { id: typeId } });
        if (!txType) return { error: "Invalid Transaction Type" };

        // Calculate signed amount
        const signedAmount = txType.direction === "IN" ? amount : -amount;

        const finalUserId = userId || 1;

        const tx = await prisma.transaction.create({
            data: {
                date: new Date(),
                amount,
                signedAmount,
                txTypeId: typeId,
                categoryId,
                personId,
                note,
                userId: finalUserId
            } as any,
        });

        await (prisma as any).activityLog.create({
            data: {
                action: "CREATE",
                entity: "Transaction",
                entityId: tx.id,
                userId: finalUserId,
            },
        });

        // Trigger recalculation
        await recalcDayBalance(today);

        return { success: true, data: tx };
    } catch (e: any) {
        return { error: e.message || "Failed to create transaction" };
    }
}

export async function listTransactions() {
    return prisma.transaction.findMany({
        orderBy: { date: "asc" },
        include: {
            person: true,
            category: true,
            txType: true,
            user: true,
        },
    });
}

export async function deleteTransaction(id: number, userId: number) {
    try {
        // Check if exists
        const tx = await prisma.transaction.findUnique({ where: { id } });
        if (!tx) return { error: "Transaction not found" };

        const txDate = new Date(tx.date);
        txDate.setHours(0, 0, 0, 0);

        const ledger = await prisma.dayLedger.findUnique({
            where: { date: txDate },
        });

        if (!ledger || ledger.isClosed) {
            return { error: "Day is closed. No changes allowed." };
        }

        await prisma.transaction.delete({
            where: { id },
        });

        await (prisma as any).activityLog.create({
            data: {
                action: "DELETE",
                entity: "Transaction",
                entityId: id,
                userId,
            },
        });

        // Trigger recalculation
        await recalcDayBalance(txDate);
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to delete transaction" };
    }
}

export async function updateTransaction(
    id: number,
    userId: number,
    data: {
        date: Date;
        amount: number;
        txTypeId: number;
        note?: string;
    }
) {
    try {
        // We need old transaction to know which day(s) to recalc if date changes
        const oldTx = await prisma.transaction.findUnique({ where: { id } });
        if (!oldTx) return { error: "Transaction not found" };

        const oldDate = new Date(oldTx.date);
        oldDate.setHours(0, 0, 0, 0);

        const newDate = new Date(data.date);
        newDate.setHours(0, 0, 0, 0);

        // Check ledger for OLD date
        const oldLedger = await prisma.dayLedger.findUnique({ where: { date: oldDate } });
        if (!oldLedger || oldLedger.isClosed) return { error: "Original transaction day is closed." };

        // Check ledger for NEW date (if different)
        if (oldDate.getTime() !== newDate.getTime()) {
            const newLedger = await prisma.dayLedger.findUnique({ where: { date: newDate } });
            if (!newLedger || newLedger.isClosed) return { error: "Target transaction day is closed." };
        }

        const txType = await prisma.txType.findUnique({ where: { id: data.txTypeId } });
        if (!txType) return { error: "Invalid Transaction Type" };

        const signedAmount = txType.direction === "IN" ? data.amount : -data.amount;

        await prisma.transaction.update({
            where: { id },
            data: {
                ...data,
                signedAmount,
            } as any,
        });

        await (prisma as any).activityLog.create({
            data: {
                action: "UPDATE",
                entity: "Transaction",
                entityId: id,
                userId,
            },
        });

        // Trigger recalculation for both old and new dates
        await recalcDayBalance(oldDate);
        if (oldDate.getTime() !== newDate.getTime()) {
            await recalcDayBalance(newDate);
        }
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to update transaction" };
    }
}
export async function listCategories() {
    return prisma.category.findMany({ orderBy: { name: "asc" } });
}

export async function listTxTypes() {
    return prisma.txType.findMany({ orderBy: { name: "asc" } });
}

export async function getAppMeta() {
    return prisma.appMeta.findUnique({ where: { id: 1 } });
}

export async function listPersons() {
    return prisma.person.findMany({ orderBy: { name: "asc" } });
}
