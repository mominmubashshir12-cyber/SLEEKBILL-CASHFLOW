import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    const meta = await prisma.appMeta.findUnique({ where: { id: 1 } });
    console.log("AppMeta:", meta);

    const categories = await prisma.category.findMany();
    console.log("Categories:", categories.map((c: any) => c.name));

    if (!meta || meta.openingBalance !== 0 || meta.currency !== "INR") {
        throw new Error("AppMeta verification failed");
    }

    const expectedCats = ["Sale", "Expense", "Supplier", "Loan"];
    const catNames = categories.map((c: any) => c.name);
    const allCatsPresent = expectedCats.every((c) => catNames.includes(c));

    if (!allCatsPresent) {
        throw new Error("Category verification failed");
    }

    console.log("Verification Passed");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
