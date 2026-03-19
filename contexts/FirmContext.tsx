"use client";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3456";

interface Firm {
    id: number;
    name: string;
    code: string;
    gstin?: string;
    businessName?: string;
    isActive?: boolean;
}

interface FirmContextType {
    currentFirm: Firm | null;
    firms: Firm[];
    switchFirm: (firmId: number) => void;
    refreshFirms: () => Promise<void>;
    isFirmsLoading: boolean;
}

const FirmContext = createContext<FirmContextType>({
    currentFirm: null, firms: [], switchFirm: () => { }, refreshFirms: async () => { }, isFirmsLoading: true
});

export function FirmProvider({ children }: { children: ReactNode }) {
    const [firms, setFirms] = useState<Firm[]>([]);
    const [currentFirm, setCurrentFirm] = useState<Firm | null>(null);
    const [isFirmsLoading, setIsFirmsLoading] = useState(true);

    useEffect(() => { loadFirms(); }, []);

    async function loadFirms() {
        try {
            // Strict 10-second timeout to prevent infinite UI hangs if sidecar deadlocks
            const res = await fetch(`${API_BASE_URL}/api/firms`, {
                signal: AbortSignal.timeout(10000)
            });
            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.error || `Server returned ${res.status}: ${res.statusText}`);
            }
            const data = await res.json();

            if (!Array.isArray(data)) {
                throw new Error("Invalid format: Firms data is not an array");
            }

            setFirms(data);

            // Restore last selected firm from localStorage
            const savedFirmId = localStorage.getItem("currentFirmId");
            const firm = data.find((f: Firm) => f.id === Number(savedFirmId)) || data[0];
            if (firm) {
                setCurrentFirm(firm);
                localStorage.setItem("currentFirmId", String(firm.id));
            }
        } catch (e) {
            console.error("Failed to load firms", e);
        } finally {
            setIsFirmsLoading(false);
        }
    }

    function switchFirm(firmId: number) {
        const firm = firms.find(f => f.id === firmId);
        if (firm) {
            setCurrentFirm(firm);
            localStorage.setItem("currentFirmId", String(firmId));
        }
    }

    return (
        <FirmContext.Provider value={{ currentFirm, firms, switchFirm, refreshFirms: loadFirms, isFirmsLoading }}>
            {children}
        </FirmContext.Provider>
    );
}

export const useFirm = () => useContext(FirmContext);
