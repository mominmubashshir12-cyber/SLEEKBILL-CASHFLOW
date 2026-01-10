"use server";

import { prisma } from "@/lib/db";

export async function getOrCreatePerson(name: string) {
    const trimmed = name.trim();

    if (!trimmed) return null;

    const existing = await prisma.person.findUnique({
        where: { name: trimmed },
    });

    if (existing) return existing;

    return prisma.person.create({
        data: { name: trimmed },
    });
}

export async function listPersonsWithLedger() {
    const persons = await prisma.person.findMany({
        include: {
            transactions: { include: { txType: true } },
        },
    });

    return persons.map((p) => {
        let balance = 0;

        for (const t of p.transactions as any[]) {
            if (t.txType?.direction === "IN") balance += t.amount;
            else balance -= t.amount;
        }

        return {
            id: p.id,
            name: p.name,
            balance,
            totalIn: (p.transactions as any[])
                .filter((t) => t.txType?.direction === "IN")
                .reduce((s, t) => s + t.amount, 0),
            totalOut: (p.transactions as any[])
                .filter((t) => t.txType?.direction !== "IN")
                .reduce((s, t) => s + t.amount, 0),
        };
    });
}
export async function getPersonDetails(id: number) {
    return prisma.person.findUnique({
        where: { id },
        include: {
            transactions: {
                orderBy: { date: "asc" },
                include: {
                    txType: true,
                },
            },
        },
    });
}
