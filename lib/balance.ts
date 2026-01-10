import { Transaction } from "@prisma/client";

export function calculateRunningBalances<T extends Transaction>(
    openingBalance: number,
    transactions: T[]
) {
    let balance = openingBalance;

    // Create a copy to avoid mutating the original array if that matters, though sort usually mutates.
    // We assume transactions list from Prisma is mutable.
    return [...transactions]
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .map((t: any) => {
            if (t.txType?.direction === "IN") balance += t.amount;
            else balance -= t.amount;

            return {
                ...t,
                runningBalance: balance,
            };
        });
}
