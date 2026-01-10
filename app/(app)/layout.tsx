"use client";

import AuthGuard from "@/components/AuthGuard";
import Sidebar from "@/components/Sidebar";
import { LogoutButton } from "@/components/Logout";
import { useEffect } from "react";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {


    return (
        <AuthGuard>
            <div className="flex w-screen h-screen overflow-hidden">
                <Sidebar />
                <main className="flex-1 overflow-y-auto bg-gradient-to-br from-slate-900 to-slate-950 p-4 relative">
                    <LogoutButton />
                    {children}
                </main>
            </div>
        </AuthGuard>
    );
}
