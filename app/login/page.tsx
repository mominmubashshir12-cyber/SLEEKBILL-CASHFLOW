"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";
import { Loader2, User, Lock, ShieldCheck, KeyRound } from "lucide-react";
import "./login.css";

const API_URL = "http://localhost:3456";

export default function LoginPage() {
    const { login } = useAuth();
    const router = useRouter();
    const [view, setView] = useState<'LOGIN' | 'RECOVER' | 'SETUP'>('LOGIN');

    // Login/Setup State
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [err, setErr] = useState("");
    const [loading, setLoading] = useState(false);
    const [checkingStatus, setCheckingStatus] = useState(true);

    // Initial Mounted Animation State
    const [mounted, setMounted] = useState(false);
    const [panelsJoined, setPanelsJoined] = useState(false);
    const [exiting, setExiting] = useState(false);

    // Check system status on load
    useEffect(() => {
        setTimeout(() => {
            fetch(`${API_URL}/api/auth/status`)
                .then(res => res.json())
                .then(data => {
                    if (data.hasUsers === false) {
                        setView('SETUP');
                    }
                    setCheckingStatus(false);
                    setTimeout(() => setMounted(true), 10);
                    setTimeout(() => setPanelsJoined(true), 300);
                })
                .catch(e => {
                    console.error("Status check failed", e);
                    setCheckingStatus(false);
                    setTimeout(() => setMounted(true), 10);
                    setTimeout(() => setPanelsJoined(true), 300);
                });
        }, 800);
    }, []);

    // Recovery State
    const [step, setStep] = useState(1); // 1: username, 2: answer
    const [question, setQuestion] = useState('');
    const [answer, setAnswer] = useState('');
    const [newPass, setNewPass] = useState('');

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErr("");

        let retries = 3;
        while (retries > 0) {
            try {
                const endpoint = view === 'SETUP' ? '/api/auth/setup' : '/api/auth/login';
                const body = view === 'SETUP'
                    ? { username, password, question, answer }
                    : { username, password };

                const response = await fetch(`${API_URL}${endpoint}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });

                if (response.status === 401) {
                    setErr("Invalid credentials. Please try again.");
                    setLoading(false);
                    return;
                }

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || "Server error");
                }

                const userData = await response.json();
                setExiting(true);
                setTimeout(() => {
                    login(userData);
                    router.replace("/dashboard");
                }, 800);
                return;
            } catch (error: any) {
                console.error('Attempt failed:', error);
                if (view === 'SETUP') {
                    setErr(error.message);
                    setLoading(false);
                    return;
                }

                retries--;
                if (retries > 0) {
                    setErr(`Connecting... (Retrying in 2s)`);
                    await new Promise(r => setTimeout(r, 2000));
                } else {
                    setErr("Connection error. Please ensure the server is running.");
                }
            }
        }
        setLoading(false);
    };

    const fetchQuestion = async () => {
        if (!username) {
            setErr("Please enter your username first");
            return;
        }
        setErr("");
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/api/auth/question/${username}`);
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to fetch security question.");

            if (!data.question) {
                setErr("This user has not set up a security question. Contact Admin.");
                return;
            }

            setQuestion(data.question);
            setStep(2);
        } catch (e: any) {
            setErr(e.message);
        } finally {
            setLoading(false);
        }
    };

    const handleRecover = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErr("");
        try {
            const res = await fetch(`${API_URL}/api/auth/recover`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, answer, newPassword: newPass })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Password reset failed.");

            setView('LOGIN');
            setPassword("");
            setNewPass("");
            setAnswer("");
            setStep(1);
            setErr("Password reset successfully! Please login.");
        } catch (e: any) {
            setErr(e.message);
        } finally {
            setLoading(false);
        }
    };

    if (checkingStatus) {
        return (
            <div className="min-h-screen bg-[#05050a] flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,198,255,0.05)_0%,transparent_50%)] animate-pulse-slow"></div>
                <Loader2 className="w-10 h-10 text-cyan-400 animate-spin z-10 filter drop-shadow-[0_0_10px_rgba(0,198,255,0.8)]" />
                <div className="text-cyan-400/80 font-light tracking-[0.3em] text-xs uppercase mt-6 z-10 animate-pulse">Initializing System</div>
            </div>
        );
    }

    const isToggled = view === 'RECOVER' || view === 'SETUP';

    return (
        <div className="min-h-screen bg-[#05050A] flex items-center justify-center p-4 font-sans antialiased text-white relative overflow-hidden">

            {/* Animated Background Mesh */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-[20%] -left-[10%] w-[60vw] h-[60vw] bg-cyan-900/20 rounded-full blur-[120px] mix-blend-screen opacity-50 animate-blob" />
                <div className="absolute top-[20%] -right-[10%] w-[50vw] h-[50vw] bg-blue-900/20 rounded-full blur-[100px] mix-blend-screen opacity-50 animate-blob animation-delay-2000" />
                <div className="absolute -bottom-[20%] left-[20%] w-[50vw] h-[50vw] bg-violet-900/10 rounded-full blur-[100px] mix-blend-screen opacity-40 animate-blob animation-delay-4000" />
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:30px_30px] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black,transparent)]" />
            </div>


            <div className={`auth-wrapper z-10 ${isToggled ? 'toggled' : ''} ${mounted ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-8 scale-[0.98]'} ${!panelsJoined || exiting ? 'split' : ''} transition-all duration-1000 ease-out`}>

                {/* Left Form: LOGIN */}
                <div className={`form-container sign-in-container flex flex-col items-center justify-center px-12 z-20 ${!isToggled ? 'pointer-events-auto' : 'pointer-events-none'}`}>
                    <div className="w-full max-w-[280px]">
                        <h1 className={`text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 mb-8 tracking-tight transform transition-all duration-700 delay-100 ${!isToggled ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0'}`}>
                            Login
                        </h1>

                        <form onSubmit={handleLogin} className="w-full space-y-6">
                            <div className={`relative w-full input-group transition-all duration-700 delay-200 ${!isToggled ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0'}`}>
                                <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Username</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={e => setUsername(e.target.value)}
                                        className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-2 pl-1 pr-8 outline-none transition-colors placeholder:text-gray-600 focus:text-cyan-50"
                                        placeholder="Enter your username"
                                        required
                                    />
                                    <User className="absolute right-0 bottom-2 w-4 h-4 text-gray-500 transition-colors" />
                                    <div className="input-line"></div>
                                </div>
                            </div>

                            <div className={`relative w-full input-group transition-all duration-700 delay-300 ${!isToggled ? 'translate-x-0 opacity-100' : '-translate-x-8 opacity-0'}`}>
                                <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Password</label>
                                <div className="relative">
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={e => setPassword(e.target.value)}
                                        className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-2 pl-1 pr-8 outline-none transition-colors placeholder:text-gray-600 focus:text-cyan-50"
                                        placeholder="••••••••"
                                        required
                                    />
                                    <Lock className="absolute right-0 bottom-2 w-4 h-4 text-gray-500 transition-colors" />
                                    <div className="input-line"></div>
                                </div>
                            </div>

                            {err && view === 'LOGIN' && (
                                <div className={`text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 p-2.5 rounded-lg text-xs mt-4 text-center animate-in fade-in slide-in-from-top-2 duration-300`}>
                                    {err}
                                </div>
                            )}

                            <div className={`pt-2 transition-all duration-700 delay-400 ${!isToggled ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
                                <button
                                    type="submit" disabled={loading}
                                    className="btn-shimmer w-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl py-3 text-white font-bold tracking-wide text-sm shadow-[0_8px_20px_rgba(0,198,255,0.3)] hover:shadow-[0_8px_25px_rgba(0,198,255,0.5)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all flex items-center justify-center transform disabled:opacity-70 disabled:hover:translate-y-0"
                                >
                                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Login'}
                                </button>
                            </div>

                            <div className={`mt-6 text-center shadow-inner text-xs text-gray-400 transition-all duration-700 delay-500 ${!isToggled ? 'opacity-100' : 'opacity-0'}`}>
                                Don't have an account?{' '}
                                <button type="button" onClick={() => { setView('RECOVER'); setErr(""); step !== 1 && setStep(1); }} className="text-cyan-400 font-semibold hover:text-cyan-300 transition-colors ml-1 hover:underline underline-offset-2">
                                    Sign Up
                                </button>
                            </div>
                        </form>
                    </div>
                </div>

                {/* Right Form: RECOVER / SETUP */}
                <div className={`form-container sign-up-container flex flex-col items-center justify-center px-12 z-10 ${isToggled ? 'pointer-events-auto' : 'pointer-events-none'}`}>
                    <div className="w-full max-w-[280px]">
                        <h1 className={`text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400 mb-8 tracking-tight transform transition-all duration-700 delay-100 ${isToggled ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'}`}>
                            {view === 'SETUP' ? 'Admin Setup' : 'Recovery'}
                        </h1>

                        <form onSubmit={view === 'SETUP' ? handleLogin : handleRecover} className="w-full space-y-5">
                            {err && (view === 'RECOVER' || view === 'SETUP') && (
                                <div className={`text-xs mb-4 text-center p-2.5 rounded-lg border animate-in fade-in slide-in-from-top-2 duration-300 ${err.toLowerCase().includes('success') ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'text-cyan-300 bg-cyan-500/10 border-cyan-500/20 shadow-[0_0_15px_rgba(0,198,255,0.1)]'}`}>
                                    {err}
                                </div>
                            )}

                            {view === 'RECOVER' && step === 1 && (
                                <div className={`space-y-6 transition-all duration-700 delay-200 ${isToggled ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'}`}>
                                    <div className="relative w-full input-group">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Username</label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                value={username}
                                                onChange={e => setUsername(e.target.value)}
                                                className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-2 pl-1 pr-8 outline-none transition-colors placeholder:text-gray-600 focus:text-cyan-50"
                                                placeholder="Enter username"
                                                required
                                            />
                                            <User className="absolute right-0 bottom-2 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <button
                                        type="button" onClick={fetchQuestion} disabled={loading}
                                        className="btn-shimmer w-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl py-3 text-white font-bold tracking-wide text-sm shadow-[0_8px_20px_rgba(0,198,255,0.3)] hover:shadow-[0_8px_25px_rgba(0,198,255,0.5)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all flex items-center justify-center transform disabled:opacity-70"
                                    >
                                        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Continue'}
                                    </button>
                                </div>
                            )}

                            {view === 'RECOVER' && step === 2 && (
                                <div className={`space-y-5 animate-in slide-in-from-right-8 fade-in flex flex-col duration-500`}>
                                    <div className="bg-gradient-to-br from-cyan-500/10 to-blue-500/5 border border-cyan-500/20 rounded-xl p-4 text-xs text-cyan-100 shadow-[0_4px_15px_rgba(0,198,255,0.05)] backdrop-blur-sm">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 block mb-1.5 opacity-80">Security Question:</span>
                                        <span className="text-sm font-medium">{question}</span>
                                    </div>
                                    <div className="relative w-full input-group transition-all duration-300 delay-100">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Answer</label>
                                        <div className="relative">
                                            <input type="text" value={answer} onChange={e => setAnswer(e.target.value)} className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-2 pl-1 pr-8 outline-none transition-colors focus:text-cyan-50 placeholder:text-gray-600" placeholder="Your answer" required />
                                            <ShieldCheck className="absolute right-0 bottom-2 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <div className="relative w-full input-group transition-all duration-300 delay-200">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">New Password</label>
                                        <div className="relative">
                                            <input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-2 pl-1 pr-8 outline-none transition-colors focus:text-cyan-50 placeholder:text-gray-600" placeholder="••••••••" required />
                                            <Lock className="absolute right-0 bottom-2 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <div className="pt-2">
                                        <button
                                            type="submit" disabled={loading}
                                            className="btn-shimmer w-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl py-3 text-white font-bold tracking-wide text-sm shadow-[0_8px_20px_rgba(0,198,255,0.3)] hover:shadow-[0_8px_25px_rgba(0,198,255,0.5)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all flex items-center justify-center transform disabled:opacity-70"
                                        >
                                            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Reset Password'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {view === 'SETUP' && (
                                <div className={`space-y-5 max-h-[340px] overflow-y-auto pr-2 pb-2 custom-scrollbar transition-all duration-700 delay-200 ${isToggled ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0'}`}>
                                    <div className="relative input-group">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Username</label>
                                        <div className="relative">
                                            <input type="text" value={username} onChange={e => setUsername(e.target.value)} className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-1.5 pl-1 pr-8 outline-none focus:text-cyan-50 transition-colors" required />
                                            <User className="absolute right-0 bottom-1.5 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <div className="relative input-group">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Password</label>
                                        <div className="relative">
                                            <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-1.5 pl-1 pr-8 outline-none focus:text-cyan-50 transition-colors" required />
                                            <Lock className="absolute right-0 bottom-1.5 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <div className="relative input-group">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Security Question</label>
                                        <div className="relative">
                                            <input type="text" value={question} onChange={e => setQuestion(e.target.value)} className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-1.5 pl-1 pr-8 outline-none focus:text-cyan-50 transition-colors placeholder:text-gray-600" placeholder="e.g. First pet's name?" required />
                                            <ShieldCheck className="absolute right-0 bottom-1.5 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <div className="relative input-group">
                                        <label className="block text-[10px] font-semibold tracking-wider text-gray-400 uppercase mb-1">Security Answer</label>
                                        <div className="relative">
                                            <input type="text" value={answer} onChange={e => setAnswer(e.target.value)} className="w-full bg-transparent border-b border-gray-600/30 text-white text-sm py-1.5 pl-1 pr-8 outline-none focus:text-cyan-50 transition-colors" required />
                                            <KeyRound className="absolute right-0 bottom-1.5 w-4 h-4 text-gray-500" />
                                            <div className="input-line"></div>
                                        </div>
                                    </div>
                                    <div className="pt-2">
                                        <button
                                            type="submit" disabled={loading}
                                            className="btn-shimmer w-full bg-gradient-to-r from-cyan-500 to-blue-600 rounded-xl py-3 text-white font-bold tracking-wide text-sm shadow-[0_8px_20px_rgba(0,198,255,0.3)] hover:shadow-[0_8px_25px_rgba(0,198,255,0.5)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] transition-all flex items-center justify-center transform disabled:opacity-70"
                                        >
                                            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Create Admin'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {view === 'RECOVER' && (
                                <div className={`mt-6 text-center text-xs text-gray-400 transition-all duration-700 delay-300 ${isToggled ? 'opacity-100' : 'opacity-0'}`}>
                                    Remembered it?{' '}
                                    <button type="button" onClick={() => { setView('LOGIN'); setErr(""); setStep(1); }} className="text-cyan-400 font-semibold hover:text-cyan-300 transition-colors ml-1 hover:underline underline-offset-2">
                                        Login
                                    </button>
                                </div>
                            )}
                        </form>
                    </div>
                </div>

                {/* OVERLAY */}
                <div className="overlay-container pointer-events-none">
                    <div className="overlay">
                        <div className="overlay-panel overlay-left">
                            <h2 className="text-4xl font-extrabold text-white mb-6 drop-shadow-md tracking-tight">HELLO AGAIN!</h2>
                            <p className="text-white/90 text-sm max-w-[220px] mx-auto font-medium leading-relaxed drop-shadow-sm">
                                {view === 'SETUP' ? "Initialize your dashboard. Your cashflow journey starts here." : "Just a few details to recover access to your Horizon dashboard."}
                            </p>
                        </div>
                        <div className="overlay-panel overlay-right">
                            <h2 className="text-4xl font-extrabold text-white mb-6 drop-shadow-md tracking-tight">WELCOME BACK!</h2>
                            <p className="text-white/90 text-sm max-w-[220px] mx-auto font-medium leading-relaxed drop-shadow-sm">
                                Enter your credentials to seamlessly access your intelligent dashboard.
                            </p>
                        </div>
                    </div>
                </div>

            </div>
        </div>
    );
}
