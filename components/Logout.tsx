"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";

export function LogoutButton() {
    const { user, logout } = useAuth();
    const router = useRouter();

    if (!user) return null;

    return (
        <div className="absolute top-4 right-4 flex items-center gap-4">
            <span className="text-slate-300">
                {user.username} <span className="text-slate-500 text-xs">({user.role})</span>
            </span>
            <div className="flex gap-2">
                <button
                    onClick={() => router.push("/login")}
                    className="bg-blue-900/50 hover:bg-blue-900 text-blue-200 px-3 py-1 rounded text-sm transition-colors"
                >
                    Switch User
                </button>
                <button
                    onClick={() => {
                        logout();
                        router.replace("/login");
                    }}
                    className="bg-red-900/50 hover:bg-red-900 text-red-200 px-3 py-1 rounded text-sm transition-colors"
                >
                    Logout
                </button>
            </div>
        </div>
    );
}
