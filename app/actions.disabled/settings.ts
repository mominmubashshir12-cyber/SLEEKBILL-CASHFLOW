"use server";

import { prisma } from "@/lib/db";

// TX TYPES
export async function createTxType(name: string, direction: "IN" | "OUT") {
    return (prisma as any).txType.create({
        data: { name, direction },
    });
}

export async function deleteTxType(id: number) {
    return (prisma as any).txType.delete({ where: { id } });
}

export async function listTxTypes() {
    return (prisma as any).txType.findMany({ orderBy: { id: "asc" } });
}

// CATEGORIES
export async function createCategory(name: string) {
    return prisma.category.create({ data: { name } });
}

export async function deleteCategory(id: number) {
    return prisma.category.delete({ where: { id } });
}

export async function listCategories() {
    return prisma.category.findMany({ orderBy: { id: "asc" } });
}
