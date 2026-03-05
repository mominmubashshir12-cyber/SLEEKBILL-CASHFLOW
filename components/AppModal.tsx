"use client";

import { useEffect, useRef } from "react";
import { X, Info, CheckCircle, AlertTriangle, XCircle } from "lucide-react";
import type { ModalType } from "@/app/context/ModalContext";

interface AppModalProps {
    isOpen: boolean;
    message: string;
    title: string;
    type: ModalType;
    mode: "alert" | "confirm";
    confirmText: string;
    cancelText: string;
    onConfirm: () => void;
    onCancel: () => void;
}

const typeConfig = {
    info: {
        icon: Info,
        accentFrom: "from-blue-600",
        accentTo: "to-cyan-400",
        glowColor: "rgba(59,130,246,0.15)",
        glowBorder: "border-blue-500/20",
        iconBg: "bg-blue-500/10",
        iconBorder: "border-blue-500/20",
        iconColor: "text-blue-400",
        iconHoverFill: "bg-blue-500/20",
        btnGradient: "from-blue-600 to-blue-500",
        btnShadow: "rgba(59,130,246,0.3)",
        btnShadowHover: "rgba(59,130,246,0.5)",
        btnBorder: "border-blue-400/20",
    },
    success: {
        icon: CheckCircle,
        accentFrom: "from-emerald-600",
        accentTo: "to-green-400",
        glowColor: "rgba(16,185,129,0.15)",
        glowBorder: "border-emerald-500/20",
        iconBg: "bg-emerald-500/10",
        iconBorder: "border-emerald-500/20",
        iconColor: "text-emerald-400",
        iconHoverFill: "bg-emerald-500/20",
        btnGradient: "from-emerald-600 to-emerald-500",
        btnShadow: "rgba(16,185,129,0.3)",
        btnShadowHover: "rgba(16,185,129,0.5)",
        btnBorder: "border-emerald-400/20",
    },
    error: {
        icon: XCircle,
        accentFrom: "from-red-600",
        accentTo: "to-rose-400",
        glowColor: "rgba(244,63,94,0.15)",
        glowBorder: "border-red-500/20",
        iconBg: "bg-red-500/10",
        iconBorder: "border-red-500/20",
        iconColor: "text-rose-400",
        iconHoverFill: "bg-red-500/20",
        btnGradient: "from-red-600 to-rose-500",
        btnShadow: "rgba(225,29,72,0.3)",
        btnShadowHover: "rgba(225,29,72,0.5)",
        btnBorder: "border-red-400/20",
    },
    warning: {
        icon: AlertTriangle,
        accentFrom: "from-amber-500",
        accentTo: "to-yellow-400",
        glowColor: "rgba(245,158,11,0.15)",
        glowBorder: "border-amber-500/20",
        iconBg: "bg-amber-500/10",
        iconBorder: "border-amber-500/20",
        iconColor: "text-amber-400",
        iconHoverFill: "bg-amber-500/20",
        btnGradient: "from-amber-600 to-amber-500",
        btnShadow: "rgba(245,158,11,0.3)",
        btnShadowHover: "rgba(245,158,11,0.5)",
        btnBorder: "border-amber-400/20",
    },
};

export default function AppModal({
    isOpen,
    message,
    title,
    type,
    mode,
    confirmText,
    cancelText,
    onConfirm,
    onCancel,
}: AppModalProps) {
    const confirmBtnRef = useRef<HTMLButtonElement>(null);
    const cfg = typeConfig[type];
    const Icon = cfg.icon;

    // Focus confirm button when modal opens
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => confirmBtnRef.current?.focus(), 50);
        }
    }, [isOpen]);

    // Handle Escape key
    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: KeyboardEvent) => {
            if (e.key === "Escape") onCancel();
            if (e.key === "Enter") onConfirm();
        };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [isOpen, onCancel, onConfirm]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                style={{ animation: "modalFadeIn 200ms ease-out" }}
                onClick={onCancel}
            />

            {/* Modal */}
            <div
                className={`relative w-full max-w-sm bg-[#0a0d1a] border ${cfg.glowBorder} rounded-2xl overflow-hidden`}
                style={{
                    boxShadow: `0 0 50px ${cfg.glowColor}`,
                    animation: "modalZoomIn 200ms ease-out",
                }}
            >
                {/* Top accent bar */}
                <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${cfg.accentFrom} ${cfg.accentTo}`} />
                <div
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-20 blur-[40px] pointer-events-none"
                    style={{ backgroundColor: cfg.glowColor }}
                />

                {/* Close button */}
                <button
                    onClick={onCancel}
                    className="absolute top-4 right-4 text-text-tertiary hover:text-text-primary transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                {/* Content */}
                <div className="px-6 pt-10 pb-8 text-center relative z-10">
                    {/* Icon badge */}
                    <div
                        className={`w-16 h-16 ${cfg.iconBg} border ${cfg.iconBorder} rounded-full flex items-center justify-center mx-auto mb-5 relative group overflow-hidden`}
                        style={{ boxShadow: `0 0 20px ${cfg.glowColor}` }}
                    >
                        <div className={`absolute inset-0 ${cfg.iconHoverFill} translate-y-[100%] group-hover:translate-y-0 transition-transform duration-300 ease-out`} />
                        <Icon className={`w-7 h-7 ${cfg.iconColor} relative z-10`} />
                    </div>

                    {/* Title + message */}
                    <h2 className="text-xl font-bold tracking-tight text-white mb-2">{title}</h2>
                    <p className="text-sm text-text-tertiary font-medium leading-relaxed mb-8">{message}</p>

                    {/* Buttons */}
                    <div className="flex items-center gap-3">
                        {mode === "confirm" && (
                            <button
                                onClick={onCancel}
                                className="flex-1 py-3 px-4 rounded-xl font-semibold text-sm text-text-secondary bg-surface hover:bg-surface-hover hover:text-text-primary border border-border-base hover:border-brand-primary/50 transition-all active:scale-[0.98]"
                            >
                                {cancelText}
                            </button>
                        )}
                        <button
                            ref={confirmBtnRef}
                            onClick={onConfirm}
                            className={`flex-1 py-3 px-4 rounded-xl font-semibold text-sm text-white bg-gradient-to-r ${cfg.btnGradient} ${cfg.btnBorder} border transition-all active:scale-[0.98] outline-none focus:ring-2 focus:ring-white/20`}
                            style={{
                                boxShadow: `0 5px 15px ${cfg.btnShadow}`,
                            }}
                            onMouseEnter={(e) => {
                                (e.target as HTMLElement).style.boxShadow = `0 8px 25px ${cfg.btnShadowHover}`;
                            }}
                            onMouseLeave={(e) => {
                                (e.target as HTMLElement).style.boxShadow = `0 5px 15px ${cfg.btnShadow}`;
                            }}
                        >
                            {confirmText}
                        </button>
                    </div>
                </div>
            </div>

            {/* Keyframe styles */}
            <style dangerouslySetInnerHTML={{
                __html: `
                @keyframes modalFadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes modalZoomIn {
                    from { opacity: 0; transform: scale(0.95); }
                    to { opacity: 1; transform: scale(1); }
                }
            `}} />
        </div>
    );
}
