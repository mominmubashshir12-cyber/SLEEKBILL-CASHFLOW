import { prisma } from "@/lib/db";

export default async function PersonPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    const person = await prisma.person.findUnique({
        where: { id: Number(id) },
        include: {
            transactions: {
                orderBy: { date: "asc" },
                include: {
                    txType: true,
                },
            },
        },
    });

    if (!person) return <div>Person not found</div>;

    let balance = 0;

    return (
        <div className="max-w-2xl">
            <h1 className="text-2xl font-bold mb-4">{person.name}</h1>

            <div className="space-y-2">
                {person.transactions.map((t) => {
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
    );
}
