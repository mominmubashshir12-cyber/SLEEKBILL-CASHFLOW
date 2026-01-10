"use server";

import { prisma } from "@/lib/db";
import { cookies } from "next/headers";

export async function login(username: string, password: string) {
    const u = await (prisma as any).user.findFirst({
        where: { username, password },
    });

    if (!u) return null;

    const userData = {
        id: u.id,
        username: u.username,
        role: u.role,
    };

    // Set cookie for server actions
    const cookieStore = await cookies();
    cookieStore.set("user", JSON.stringify(userData), { httpOnly: true, path: "/" }); // Added path: "/" just in case

    return userData;
}

export async function getCurrentUser() {
    const cookieStore = await cookies();
    const userCookie = cookieStore.get("user");
    if (!userCookie) return null;
    try {
        return JSON.parse(userCookie.value);
    } catch {
        return null;
    }
}
