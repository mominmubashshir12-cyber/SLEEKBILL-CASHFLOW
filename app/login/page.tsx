"use client";

import { useState } from "react";
import { login as loginAction } from "@/app/actions/auth"; // Renamed to avoid name clash
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";

export default function LoginPage() {
    const [u, setU] = useState("");
    const [p, setP] = useState("");
    const [err, setErr] = useState("");
    const { login } = useAuth(); // Get login from context
    const router = useRouter();

    return (
        <div className="min-h-screen w-screen flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-950">
            <div className="w-full max-w-sm bg-slate-800 p-8 rounded-xl shadow-lg">
                <h1 className="text-xl font-bold mb-4 text-center text-slate-100">CashFlow Login</h1>

                <input
                    className="w-full mb-3 p-2 rounded bg-slate-700 text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Username"
                    value={u}
                    onChange={(e) => setU(e.target.value)}
                />

                <input
                    type="password"
                    className="w-full mb-4 p-2 rounded bg-slate-700 text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Password"
                    value={p}
                    onChange={(e) => setP(e.target.value)}
                />

                {err && <p className="text-red-400 mb-4 text-center text-sm">{err}</p>}

                <button
                    onClick={async () => {
                        const res = await loginAction(u, p);
                        if (!res) {
                            setErr("Invalid login");
                        } else {
                            login(res); // Use context login (localStorage)
                            router.replace("/dashboard");
                        }
                    }}
                    className="w-full bg-blue-600 py-2 rounded hover:bg-blue-700 transition-colors text-white font-medium shadow-md"
                >
                    Login
                </button>
            </div>
        </div>
    );
}
