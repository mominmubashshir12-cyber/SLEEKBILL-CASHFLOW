"use client";

import { useState } from 'react';
import UserManagement from './UserManagement';
import CategoriesManager from './CategoriesManager';
import PartiesManager from './PartiesManager';
import SettingsBackup from './SettingsBackup';

import ImportManager from './ImportManager';
import { useRouter } from '@/hooks/useSafeRouter';

export default function SettingsPage() {
    const router = useRouter();
    const [showCategoriesModal, setShowCategoriesModal] = useState(false);
    const [showPartiesModal, setShowPartiesModal] = useState(false);

    return (
        <div className="p-6 space-y-6">
            <h1 className="text-3xl font-bold text-text-primary">Settings</h1>

            {/* Management Cards */}
            <SettingsBackup />
            <ImportManager />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Business Profile Card */}
                <div className="bg-surface p-6 rounded-xl border border-border-base shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-blue-500/10 rounded-lg">
                            <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <h2 className="text-xl font-bold text-text-primary mb-2">Business Profile</h2>
                            <p className="text-text-secondary text-sm mb-4">
                                Manage your company details, tax info, prefixes, and bank details.
                            </p>
                            <button
                                onClick={() => router.push('/settings/business')}
                                className="inline-flex bg-blue-600 hover:bg-blue-700 text-white font-medium px-4 py-2 rounded-lg transition-all active:scale-95 items-center gap-2"
                            >
                                Edit Profile
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Categories Card */}
                <div className="bg-surface p-6 rounded-xl border border-border-base shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-brand-primary/10 rounded-lg">
                            <svg className="w-6 h-6 text-brand-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <h2 className="text-xl font-bold text-text-primary mb-2">Categories</h2>
                            <p className="text-text-secondary text-sm mb-4">
                                Manage your transaction categories for better organization and reporting.
                            </p>
                            <button
                                onClick={() => setShowCategoriesModal(true)}
                                className="bg-brand-primary hover:bg-brand-hover text-white font-medium px-4 py-2 rounded-lg transition-all active:scale-95 flex items-center gap-2"
                            >
                                Manage Categories
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Parties Card */}
                <div className="bg-surface p-6 rounded-xl border border-border-base shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-emerald-500/10 rounded-lg">
                            <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <h2 className="text-xl font-bold text-text-primary mb-2">Parties / Persons</h2>
                            <p className="text-text-secondary text-sm mb-4">
                                Manage your business contacts, customers, and vendors.
                            </p>
                            <button
                                onClick={() => setShowPartiesModal(true)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-4 py-2 rounded-lg transition-all active:scale-95 flex items-center gap-2"
                            >
                                Manage Parties
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* User Management Section */}
            <div className="bg-surface p-6 rounded-xl border border-border-base shadow-sm">
                <div className="flex items-start gap-4 mb-6">
                    <div className="p-3 bg-purple-500/10 rounded-lg">
                        <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                    </div>
                    <div className="flex-1">
                        <h2 className="text-xl font-bold text-text-primary mb-2">User Management</h2>
                        <p className="text-text-secondary text-sm mb-4">
                            Manage user accounts and permissions for your application.
                        </p>
                    </div>
                </div>
                <UserManagement />
            </div>

            {/* Modals */}
            <CategoriesManager
                isOpen={showCategoriesModal}
                onClose={() => setShowCategoriesModal(false)}
            />
            <PartiesManager
                isOpen={showPartiesModal}
                onClose={() => setShowPartiesModal(false)}
            />
        </div>
    );
}
