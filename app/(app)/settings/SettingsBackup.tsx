"use client";
import { toast } from "sonner";

import { useState } from 'react';
import { API_BASE_URL } from '@/app/lib/api';
import { useModal } from '@/app/context/ModalContext';

export default function SettingsBackup() {
    const { showAlert, showConfirm } = useModal();
    const [restoring, setRestoring] = useState(false);

    const handleBackup = () => {
        window.location.href = `${API_BASE_URL}/backup`;
    };

    const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return;

        if (!await showConfirm("WARNING: This will overwrite ALL current data with the backup file. This action cannot be undone. Are you sure?", { title: "Restore Backup", type: "error", confirmText: "Restore" })) {
            e.target.value = ''; // Reset input
            return;
        }

        const file = e.target.files[0];
        const formData = new FormData();
        formData.append('backup', file);

        setRestoring(true);
        try {
            const res = await fetch(`${API_BASE_URL}/restore`, {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || 'Restore failed');
            }

            await toast.success( "Restore successful! The application will reload.");
            window.location.reload();
        } catch (err: any) {
            toast.error( err.message);
        } finally {
            setRestoring(false);
            e.target.value = '';
        }
    };

    return (
        <div className="bg-surface rounded-xl border border-border-base p-6 shadow-sm">
            <h2 className="text-xl font-bold text-text-primary mb-2">Data Management</h2>
            <p className="text-text-secondary mb-6">Secure your financial data by creating backups or restoring from a previous file.</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Backup Card */}
                <div className="bg-surface-highlight/30 p-5 rounded-lg border border-border-subtle hover:border-brand-primary/30 transition-colors">
                    <h3 className="font-bold text-text-primary mb-2 flex items-center gap-2">
                        <svg className="w-5 h-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Backup Data
                    </h3>
                    <p className="text-sm text-text-tertiary mb-4">
                        Download a copy of your database (.sqlite) to your computer.
                    </p>
                    <button
                        onClick={handleBackup}
                        className="w-full bg-surface border border-border-base hover:bg-surface-highlight text-text-primary font-medium py-2 rounded-lg transition-all"
                    >
                        Download Backup
                    </button>
                </div>

                {/* Restore Card */}
                <div className="bg-surface-highlight/30 p-5 rounded-lg border border-border-subtle hover:border-rose-500/30 transition-colors">
                    <h3 className="font-bold text-text-primary mb-2 flex items-center gap-2">
                        <svg className="w-5 h-5 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        Restore Data
                    </h3>
                    <p className="text-sm text-text-tertiary mb-4">
                        Restore from a backup file. <span className="text-rose-400 font-bold">This overwrites current data!</span>
                    </p>

                    <label className={`w-full bg-surface border border-border-base hover:bg-surface-highlight text-text-primary font-medium py-2 rounded-lg transition-all text-center cursor-pointer block ${restoring ? 'opacity-50 pointer-events-none' : ''}`}>
                        {restoring ? 'Restoring...' : 'Upload Backup File'}
                        <input
                            type="file"
                            accept=".sqlite,.db"
                            onChange={handleRestore}
                            className="hidden"
                            disabled={restoring}
                        />
                    </label>
                </div>
            </div>
        </div>
    );
}
