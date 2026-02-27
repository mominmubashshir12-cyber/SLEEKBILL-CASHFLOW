"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/app/context/AuthContext";

export default function ProfileManager() {
    const { user } = useAuth();

    // Change Password State
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [passMsg, setPassMsg] = useState("");

    // Security Question State
    const [question, setQuestion] = useState("");
    const [answer, setAnswer] = useState("");
    const [qMsg, setQMsg] = useState("");

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setPassMsg("");
        if (newPassword !== confirmPassword) return setPassMsg("Passwords do not match");

        try {
            const res = await fetch('http://localhost:3456/api/profile/password', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user?.id, newPassword })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            setPassMsg("Password updated successfully!");
            setNewPassword("");
            setConfirmPassword("");
        } catch (e: any) {
            setPassMsg("Error: " + e.message);
        }
    };

    const handleSetRecovery = async (e: React.FormEvent) => {
        e.preventDefault();
        setQMsg("");
        try {
            const res = await fetch('http://localhost:3456/api/auth/set-recovery', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user?.id, question, answer })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            setQMsg("Recovery question updated successfully!");
            setQuestion("");
            setAnswer("");
        } catch (e: any) {
            setQMsg("Error: " + e.message);
        }
    };

    return (
        <div className="bg-surface p-6 rounded-xl border border-border-base shadow-sm space-y-8">
            <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-500/10 rounded-lg">
                    <svg className="w-6 h-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                </div>
                <div>
                    <h2 className="text-xl font-bold text-text-primary">Profile & Security</h2>
                    <p className="text-text-secondary text-sm">Manage your password and account recovery.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Change Password */}
                <form onSubmit={handleChangePassword} className="space-y-4">
                    <h3 className="font-bold text-text-primary border-b border-border-base pb-2">Change Password</h3>
                    <div>
                        <input
                            type="password"
                            placeholder="New Password"
                            className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <input
                            type="password"
                            placeholder="Confirm New Password"
                            className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary"
                            value={confirmPassword}
                            onChange={e => setConfirmPassword(e.target.value)}
                            required
                        />
                    </div>
                    {passMsg && <p className={`text-sm ${passMsg.includes('Error') ? 'text-red-500' : 'text-green-500'}`}>{passMsg}</p>}
                    <button type="submit" className="bg-brand-primary text-white font-bold py-2 px-4 rounded-lg hover:bg-brand-hover transition-colors">
                        Update Password
                    </button>
                </form>

                {/* Security Question */}
                <form onSubmit={handleSetRecovery} className="space-y-4">
                    <h3 className="font-bold text-text-primary border-b border-border-base pb-2">Recovery Setup</h3>
                    <p className="text-xs text-text-tertiary">Set a question to reset your password if forgotten.</p>
                    <div>
                        <input
                            type="text"
                            placeholder="Question (e.g., First pet's name?)"
                            className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary"
                            value={question}
                            onChange={e => setQuestion(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <input
                            type="text"
                            placeholder="Answer"
                            className="w-full bg-app-bg border border-border-base rounded-lg px-3 py-2 text-text-primary"
                            value={answer}
                            onChange={e => setAnswer(e.target.value)}
                            required
                        />
                    </div>
                    {qMsg && <p className={`text-sm ${qMsg.includes('Error') ? 'text-red-500' : 'text-green-500'}`}>{qMsg}</p>}
                    <button type="submit" className="bg-emerald-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-emerald-700 transition-colors">
                        Save Recovery Info
                    </button>
                </form>
            </div>
        </div>
    );
}
