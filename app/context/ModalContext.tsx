"use client";

import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import AppModal from "@/components/AppModal";

export type ModalType = "info" | "success" | "error" | "warning";

interface ModalOptions {
    title?: string;
    type?: ModalType;
    confirmText?: string;
    cancelText?: string;
}

interface ModalState {
    isOpen: boolean;
    message: string;
    title: string;
    type: ModalType;
    confirmText: string;
    cancelText: string;
    mode: "alert" | "confirm";
}

interface ModalContextType {
    showAlert: (message: string, options?: ModalOptions) => Promise<void>;
    showConfirm: (message: string, options?: ModalOptions) => Promise<boolean>;
}

const ModalContext = createContext<ModalContextType | null>(null);

export function useModal() {
    const ctx = useContext(ModalContext);
    if (!ctx) throw new Error("useModal must be used within ModalProvider");
    return ctx;
}

export function ModalProvider({ children }: { children: React.ReactNode }) {
    const [modal, setModal] = useState<ModalState>({
        isOpen: false,
        message: "",
        title: "",
        type: "info",
        confirmText: "OK",
        cancelText: "Cancel",
        mode: "alert",
    });

    const resolveRef = useRef<((value: boolean) => void) | null>(null);

    const showAlert = useCallback((message: string, options?: ModalOptions): Promise<void> => {
        return new Promise((resolve) => {
            resolveRef.current = () => resolve();
            setModal({
                isOpen: true,
                message,
                title: options?.title ?? getTitleForType(options?.type ?? "info"),
                type: options?.type ?? "info",
                confirmText: options?.confirmText ?? "OK",
                cancelText: options?.cancelText ?? "Cancel",
                mode: "alert",
            });
        });
    }, []);

    const showConfirm = useCallback((message: string, options?: ModalOptions): Promise<boolean> => {
        return new Promise((resolve) => {
            resolveRef.current = resolve;
            setModal({
                isOpen: true,
                message,
                title: options?.title ?? "Confirm",
                type: options?.type ?? "warning",
                confirmText: options?.confirmText ?? "Confirm",
                cancelText: options?.cancelText ?? "Cancel",
                mode: "confirm",
            });
        });
    }, []);

    const handleConfirm = useCallback(() => {
        resolveRef.current?.(true);
        resolveRef.current = null;
        setModal((prev) => ({ ...prev, isOpen: false }));
    }, []);

    const handleCancel = useCallback(() => {
        resolveRef.current?.(false);
        resolveRef.current = null;
        setModal((prev) => ({ ...prev, isOpen: false }));
    }, []);

    return (
        <ModalContext.Provider value={{ showAlert, showConfirm }}>
            {children}
            <AppModal
                isOpen={modal.isOpen}
                message={modal.message}
                title={modal.title}
                type={modal.type}
                mode={modal.mode}
                confirmText={modal.confirmText}
                cancelText={modal.cancelText}
                onConfirm={handleConfirm}
                onCancel={handleCancel}
            />
        </ModalContext.Provider>
    );
}

function getTitleForType(type: ModalType): string {
    switch (type) {
        case "success": return "Success";
        case "error": return "Error";
        case "warning": return "Warning";
        default: return "Notice";
    }
}
