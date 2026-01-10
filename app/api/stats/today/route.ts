import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
    try {
        const start = new Date();
        start.setHours(0, 0, 0, 0);

        const end = new Date();
        end.setHours(23, 59, 59, 999);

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

        return NextResponse.json({
            totalIn: totalInAmt,
            totalOut: totalOutAmt,
            closing: totalInAmt - totalOutAmt,
        });

    } catch (err: any) {
        console.error("STATS API ERROR:", err);
        return NextResponse.json({ error: "Stats failed" }, { status: 500 });
    }
}
