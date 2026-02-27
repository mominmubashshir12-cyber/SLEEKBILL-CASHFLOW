"use client";

import { useState } from "react";
import { useAuth } from "@/app/context/AuthContext";

export function RecoveryMigrationModal() {
    const { user, login } = useAuth();
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const [msg, setMsg] = useState("");
    const [loading, setLoading] = useState(false);

    // If user has recovery or is not logged in, don't show
    if (!user || user.hasRecovery !== false) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMsg("");

        try {
            const res = await fetch('http://localhost:3456/api/auth/set-recovery', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, question, answer })
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "Failed to update");
            }

            // Success! Update local user state
            login({ ...user, hasRecovery: true });
        } catch (e: any) {
            setMsg(e.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-surface border border-brand-primary/50 shadow-2xl rounded-2xl p-8 max-w-md w-full animate-in fade-in zoom-in duration-300">
                <div className="text-center mb-6">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/20 text-amber-500 mb-4">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">Security Update Required</h2>
                    <p className="text-text-secondary">
                        To ensure you don&apos;t lose access to your account, you must set a security question now.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-text-tertiary mb-1">Security Question</label>
                        <input
                            type="text"
                            placeholder="e.g. First pet's name?"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary focus:ring-2 focus:ring-brand-primary outline-none transition-all"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-text-tertiary mb-1">Answer</label>
                        <input
                            type="text"
                            value={answer}
                            onChange={(e) => setAnswer(e.target.value)}
                            className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary focus:ring-2 focus:ring-brand-primary outline-none transition-all"
                            required
                        />
                    </div>

                    {msg && (
                        <div className="p-3 rounded bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
                            {msg}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 bg-brand-primary hover:bg-brand-hover text-white font-bold rounded-lg transition-colors disabled:opacity-50"
                    >
                        {loading ? 'Saving...' : 'Secure My Account'}
                    </button>

                    <div className="text-center text-xs text-text-tertiary mt-2">
                        You cannot skip this step.
                    </div>
                </form>
            </div>
        </div>
    );
}
