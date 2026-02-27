"use client";

import React, { useEffect, useState } from "react";
import { Command } from "cmdk";
import { useRouter } from "next/navigation";
import { Search, Plus, User, Tag, Home, FileText } from "lucide-react";

export function CommandPalette() {
    const [open, setOpen] = useState(false);
    const router = useRouter();

    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                setOpen((open) => !open);
            }
        };
        document.addEventListener("keydown", down);
        return () => document.removeEventListener("keydown", down);
    }, []);

    const runCommand = (command: () => void) => {
        setOpen(false);
        command();
    };

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <Command
                className="w-full max-w-2xl bg-surface border border-border-base rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
                onKeyDown={(e) => {
                    if (e.key === "Escape") setOpen(false);
                }}
            >
                <div className="flex items-center border-b border-border-base px-4">
                    <Search className="w-5 h-5 text-text-tertiary mr-3" />
                    <Command.Input
                        placeholder="Type a command or search..."
                        className="w-full py-4 bg-transparent outline-none text-text-primary text-lg"
                    />
                </div>
                <Command.List className="max-h-[300px] overflow-y-auto p-2 scrollbar-hide">
                    <Command.Empty className="p-4 text-center text-text-tertiary text-sm">
                        No results found.
                    </Command.Empty>

                    <Command.Group heading="Navigation" className="px-2 py-3 text-xs font-bold text-text-tertiary uppercase tracking-wider">
                        <Command.Item onSelect={() => runCommand(() => router.push("/dashboard"))} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-highlight cursor-pointer text-text-primary transition-all select-none aria-selected:bg-surface-highlight">
                            <Home className="w-4 h-4" />
                            <span>Go to Dashboard</span>
                        </Command.Item>
                        <Command.Item onSelect={() => runCommand(() => router.push("/transactions"))} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-highlight cursor-pointer text-text-primary transition-all select-none aria-selected:bg-surface-highlight">
                            <FileText className="w-4 h-4" />
                            <span>View Transactions</span>
                        </Command.Item>
                        <Command.Item onSelect={() => runCommand(() => router.push("/insights"))} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-highlight cursor-pointer text-text-primary transition-all select-none aria-selected:bg-surface-highlight">
                            <span className="text-lg">🦄</span>
                            <span>Open Insights Lab</span>
                        </Command.Item>
                    </Command.Group>

                    <Command.Group heading="Management" className="px-2 py-3 text-xs font-bold text-text-tertiary uppercase tracking-wider">
                        <Command.Item onSelect={() => runCommand(() => router.push("/parties"))} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-highlight cursor-pointer text-text-primary transition-all select-none aria-selected:bg-surface-highlight">
                            <User className="w-4 h-4" />
                            <span>Manage Parties</span>
                        </Command.Item>
                        <Command.Item onSelect={() => runCommand(() => router.push("/settings"))} className="flex items-center gap-3 p-3 rounded-xl hover:bg-surface-highlight cursor-pointer text-text-primary transition-all select-none aria-selected:bg-surface-highlight">
                            <Tag className="w-4 h-4" />
                            <span>Manage Categories</span>
                        </Command.Item>
                    </Command.Group>
                </Command.List>
                <div className="flex items-center justify-between p-3 bg-surface-highlight border-t border-border-base text-[10px] text-text-tertiary">
                    <div className="flex gap-4">
                        <span><kbd className="bg-surface border border-border-base px-1 rounded shadow-sm">Enter</kbd> to select</span>
                        <span><kbd className="bg-surface border border-border-base px-1 rounded shadow-sm">Esc</kbd> to close</span>
                    </div>
                    <span><kbd className="bg-surface border border-border-base px-1 rounded shadow-sm">⌘</kbd> K Global Shortcut</span>
                </div>
            </Command>
        </div>
    );
}
