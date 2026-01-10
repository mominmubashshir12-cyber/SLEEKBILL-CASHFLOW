"use server";
import { prisma } from "@/lib/db";

import { getCurrentUser } from "@/app/actions/auth";

export async function getUsers() {
    return prisma.user.findMany({
        orderBy: { username: "asc" },
        select: { id: true, username: true, role: true }
    });
}

export async function addUser(username: string, password: string, role: "ADMIN" | "USER") {
    const me = await getCurrentUser();
    if (!me || me.role?.toUpperCase() !== "ADMIN") throw new Error("Not authorized");

    const user = await prisma.user.create({
        data: { username, password, role },
    });
}

export async function deleteUser(id: number) {
    const me = await getCurrentUser();
    if (!me || me.role?.toUpperCase() !== "ADMIN") throw new Error("Not authorized");

    // Check if exists
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) return;

    if (user.role === "ADMIN") {
        const adminCount = await prisma.user.count({
            where: { role: "ADMIN" },
        });

        if (adminCount <= 1) {
            throw new Error("Cannot delete last admin");
        }
    }

    await prisma.user.delete({
        where: { id },
    });

    await (prisma as any).activityLog.create({
        data: {
            action: "DELETE_USER",
            entity: "User",
            entityId: id,
            userId: me.id,
            description: `Deleted user ${user.username}`,
        },
    });
}
