"use server";

import { prisma } from "@/lib/db";
import { getOrCreatePerson } from "@/app/actions/person";
import { createTransaction } from "@/app/actions/transactions";

export async function submitTransaction(formData: FormData, userId: number) {
    try {
        const dateStr = String(formData.get("date"));
        const txDate = new Date(dateStr);
        const amount = Number(formData.get("amount"));
        const txTypeId = Number(formData.get("txTypeId"));
        const note = String(formData.get("note") || "");

        const personName = String(formData.get("person") || "");
        const person = await getOrCreatePerson(personName);

        const categoryName = String(formData.get("category") || "");
        let categoryId: number | undefined;

        if (categoryName.trim()) {
            const existingCategory = await prisma.category.findUnique({
                where: { name: categoryName.trim() },
            });

            if (!existingCategory) {
                const category = await prisma.category.create({
                    data: { name: categoryName.trim() },
                });
                categoryId = category.id;

                await (prisma as any).activityLog.create({
                    data: {
                        action: "CREATE_CATEGORY",
                        entity: "Category",
                        entityId: categoryId,
                        userId,
                        description: `Created category ${category.name}`,
                    },
                });
            } else {
                categoryId = existingCategory.id;
            }
        }

        const res = await createTransaction(
            amount,
            txTypeId,
            categoryId!,
            person?.id,
            note,
            userId
        );

        if (res?.error) return { error: res.error };
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to submit transaction" };
    }
}
