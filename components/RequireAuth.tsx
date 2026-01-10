"use client";

import { useEffect } from "react";

export default function RequireAuth({
    children,
}: {
    children: React.ReactNode;
}) {
    useEffect(() => {
        const u = localStorage.getItem("user");
        if (!u) location.href = "/login";
    }, []);

    return <>{children}</>;
}
