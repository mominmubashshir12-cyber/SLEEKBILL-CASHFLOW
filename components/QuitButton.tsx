"use client";

import { useEffect, useState } from "react";

export default function QuitButton() {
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
                alert("Not running in Tauri desktop environment.");
                return;
            }

            // Show confirmation dialog
            if (!window.confirm("Are you sure you want to quit the application?")) {
                return;
            }

            // Dynamically import to avoid SSR issues
            const { getCurrentWindow } = await import("@tauri-apps/api/window");
            const win = getCurrentWindow();
            await win.close();
        } catch (error) {
            console.error("Quit error:", error);
            alert("Error quitting: " + (error instanceof Error ? error.message : String(error)));
        }
    };

    if (!isTauri) {
        // Render in browser for visibility, but with alert behavior
        return (
            <button
                onClick={() => alert("This quit button works in the desktop application.")}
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
