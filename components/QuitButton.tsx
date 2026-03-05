"use client";

import { useEffect, useState } from "react";
import { useModal } from "@/app/context/ModalContext";

export default function QuitButton() {
    const { showAlert, showConfirm } = useModal();
    const [isTauri, setIsTauri] = useState(false);

    useEffect(() => {
        // Check if running in Tauri
        setIsTauri(typeof window !== "undefined" && "__TAURI__" in window);
    }, []);

    const handleQuit = async () => {
        try {
            // Debug alert to confirm click
            // alert("Quit clicked. Checking environment...");

            if (!isTauri) {
                showAlert("Not running in Tauri desktop environment.", { type: "info" });
                return;
            }

            // Show confirmation dialog
            if (!await showConfirm("Are you sure you want to quit the application?", { title: "Quit Application", type: "warning", confirmText: "Quit" })) {
                return;
            }

            // Dynamically import to avoid SSR issues
            const { getCurrentWindow } = await import("@tauri-apps/api/window");
            const win = getCurrentWindow();
            await win.close();
        } catch (error) {
            console.error("Quit error:", error);
            showAlert("Error quitting: " + (error instanceof Error ? error.message : String(error)), { type: "error" });
        }
    };

    if (!isTauri) {
        // Render in browser for visibility, but with alert behavior
        return (
            <button
                onClick={() => showAlert("This quit button works in the desktop application.", { type: "info" })}
                className="px-3 py-1.5 rounded-lg bg-red-900/10 hover:bg-red-900/20 text-red-400/70 hover:text-red-300 transition-all duration-200 text-xs font-medium border border-red-900/20"
                title="Quit Application (Desktop Only)"
            >
                Quit
            </button>
        );
    }

    return (
        <button
            onClick={handleQuit}
            className="px-3 py-1.5 rounded-lg bg-red-900/20 hover:bg-red-900/40 text-red-400 hover:text-red-300 transition-all duration-200 text-xs font-medium"
            title="Quit Application"
        >
            Quit
        </button>
    );
}
