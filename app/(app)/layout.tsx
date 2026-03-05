"use client";

import AuthGuard from "@/components/AuthGuard";
import Sidebar from "@/components/Sidebar";
import { RecoveryMigrationModal } from "@/components/RecoveryMigrationModal";
import DynamicRouteHandler from "@/components/DynamicRouteHandler";
import { useEffect } from "react";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {


    return (
        <AuthGuard>
            <div className="flex w-screen h-screen overflow-hidden bg-app-bg text-text-primary relative group">
                {/* Brand Watermark Layer */}
                <div className="fixed inset-0 pointer-events-none z-0 flex items-center justify-center overflow-hidden opacity-[0.06] select-none">
                    <div className="absolute inset-0 bg-radial-gradient from-transparent to-app-bg scale-150" />
                    <img
                        src="/logo-bg.png"
                        alt=""
                        className="w-[80vh] h-[80vh] object-contain filter blur-[2px] opacity-80"
                    />
                </div>

                <div className="z-10 relative flex w-full h-full">
                    <Sidebar />
                    <main className="flex-1 overflow-y-auto p-8 relative">
                        <RecoveryMigrationModal />
                        <DynamicRouteHandler>{children}</DynamicRouteHandler>
                    </main>
                </div>
            </div>
        </AuthGuard>
    );
}
