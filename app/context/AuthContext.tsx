"use client";

import { createContext, useContext, useEffect, useState } from "react";

type User = {
    id: string;
    username: string;
    role: string;
};

type AuthCtx = {
    user: User | null;
    loading: boolean;
    login: (u: User) => void;
    logout: () => void;
};

const AuthContext = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    // restore on load
    useEffect(() => {
        const saved = localStorage.getItem("cashflow_user");
        if (saved) {
            try {
                setUser(JSON.parse(saved));
            } catch (e) {
                console.error("Failed to parse user from storage", e);
            }
        }
        setLoading(false);
    }, []);

    const login = (u: User) => {
        localStorage.setItem("cashflow_user", JSON.stringify(u));
        setUser(u);
    };

    const logout = () => {
        localStorage.removeItem("cashflow_user");
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("AuthContext missing");
    return ctx;
}
