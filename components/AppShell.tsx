"use client";

import { usePathname } from "next/navigation";
import AuthGuard from "@/components/AuthGuard";
import AppLayout from "@/components/AppLayout";

export default function AppShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();

    if (pathname === "/login") {
        return <>{children}</>;
    }

    return (
        <AuthGuard>
            <AppLayout>{children}</AppLayout>
        </AuthGuard>
    );
}
