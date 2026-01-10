"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function RequireAuth({
    children,
}: {
    children: React.ReactNode;
}) {
    const { user, loading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && user === null) {
            router.replace("/login");
        }
    }, [user, loading, router]);

    if (loading) return null; // Or a spinner
    if (user === null) return null;

    return <>{children}</>;
}
