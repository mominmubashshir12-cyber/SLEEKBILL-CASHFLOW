"use server";

import { prisma } from "@/lib/db";

export async function getMonthlySummary(year: number, month: number) {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 1);

    const tx = await prisma.transaction.findMany({
        where: {
            date: {
                gte: start,
                lt: end,
            },
        },
        include: {
            person: true,
            category: true,
            txType: true,
        } as any,
    });

    let totalIn = 0;
    let totalOut = 0;

    const personMap = new Map<
        string,
        { in: number; out: number }
    >();

    const categoryMap = new Map<string, number>();

    for (const t of tx as any[]) {
        if (t.txType?.direction === "IN") totalIn += t.amount;
        else totalOut += t.amount;

        if (t.person) {
            const prev = personMap.get(t.person.name) || {
                in: 0,
                out: 0,
            };

            if (t.txType?.direction === "IN") prev.in += t.amount;
            else prev.out += t.amount;

            personMap.set(t.person.name, prev);
        }

        if (t.category) {
            categoryMap.set(
                t.category.name,
                (categoryMap.get(t.category.name) || 0) + t.amount
            );
        }
    }

    const persons = Array.from(personMap.entries()).map(
        ([name, v]) => ({
            name,
            totalIn: v.in,
            totalOut: v.out,
            net: v.in - v.out,
        })
    );

    const categories = Array.from(categoryMap.entries()).map(
        ([name, total]) => ({
            name,
            total,
        })
    );

    return {
        totalIn,
        totalOut,
        net: totalIn - totalOut,
        count: tx.length,
        persons,
        categories,
    };
}

export async function getMonthlyTransactionsCSV(
    year: number,
    month: number
) {
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 1);

    const tx = await prisma.transaction.findMany({
        where: {
            date: { gte: start, lt: end },
        },
        include: {
            person: true,
            category: true,
            txType: true,
        } as any,
        orderBy: { date: "asc" },
    });

    const header = [
        "Date",
        "Type",
        "Direction",
        "Amount",
        "Person",
        "Category",
        "Note",
    ];

    const rows = tx.map((t: any) => [
        t.date.toISOString().split("T")[0],
        t.txType?.name || "",
        t.txType?.direction || "",
        t.amount.toString(),
        t.person?.name || "",
        t.category?.name || "",
        (t.note || "").replace(/,/g, " "),
    ]);

    const csv =
        header.join(",") +
        "\n" +
        rows.map((r) => r.join(",")).join("\n");

    return csv;
}
