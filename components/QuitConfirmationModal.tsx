"use client";

import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { Power, X, LogOut } from "lucide-react";

export default function QuitConfirmationModal() {
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        let unlistenFn: (() => void) | undefined;

        const setupListener = async () => {
            try {
                // Check if we are running inside Tauri
                if (typeof window !== 'undefined' && ("__TAURI__" in window || "__TAURI_INTERNALS__" in window)) {
                    unlistenFn = await listen("request-close", () => {
                        setIsOpen(true);
                    });
                }
            } catch (err) {
                console.warn("Tauri listen not available", err);
            }
        };

        setupListener();

        return () => {
            if (unlistenFn) unlistenFn();
        };
    }, []);

    const handleConfirmQuit = async () => {
        try {
            if (typeof window !== 'undefined' && ("__TAURI__" in window || "__TAURI_INTERNALS__" in window)) {
                await invoke("force_quit");
            } else {
                console.log("Mock quit: Not in Tauri environment");
                setIsOpen(false);
            }
        } catch (err) {
            console.error("Failed to quit", err);
            setIsOpen(false);
        }
    };

    const handleCancel = () => {
        setIsOpen(false);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
            {/* Backdrop Blur Overlay */}
            <div
                className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300 transition-opacity"
                onClick={handleCancel}
            />

            {/* Modal Container */}
            <div className="relative w-full max-w-sm bg-[#0a0d1a] border border-red-500/20 rounded-2xl shadow-[0_0_50px_rgba(244,63,94,0.15)] overflow-hidden animate-in zoom-in-95 fade-in duration-300">

                {/* Top red glow accent */}
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-red-600 to-rose-400" />
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-20 bg-red-500/20 blur-[40px] pointer-events-none" />

                <button
                    onClick={handleCancel}
                    className="absolute top-4 right-4 text-text-tertiary hover:text-text-primary transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="px-6 pt-10 pb-8 text-center relative z-10">
                    <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-full flex items-center justify-center mx-auto mb-5 shadow-[0_0_20px_rgba(244,63,94,0.15)] relative group overflow-hidden">
                        <div className="absolute inset-0 bg-red-500/20 translate-y-[100%] group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                        <Power className="w-7 h-7 text-rose-400 relative z-10" />
                    </div>

                    <h2 className="text-xl font-bold tracking-tight text-white mb-2">Exit Horizon?</h2>
                    <p className="text-sm text-text-tertiary font-medium leading-relaxed mb-8">
                        Are you sure you want to quit the application? Any unsaved changes may be lost.
                    </p>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleCancel}
                            className="flex-1 py-3 px-4 rounded-xl font-semibold text-sm text-text-secondary bg-surface hover:bg-surface-hover hover:text-text-primary border border-border-base hover:border-brand-primary/50 transition-all active:scale-[0.98]"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleConfirmQuit}
                            className="flex-1 py-3 px-4 flex items-center justify-center gap-2 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-red-600 to-rose-500 shadow-[0_5px_15px_rgba(225,29,72,0.3)] hover:shadow-[0_8px_25px_rgba(225,29,72,0.5)] border border-red-400/20 transition-all active:scale-[0.98]"
                        >
                            <LogOut className="w-4 h-4" />
                            Quit App
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
