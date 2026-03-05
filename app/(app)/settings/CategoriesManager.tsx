"use client";

import { useState, useEffect } from 'react';
import { API_BASE_URL, type Category } from '@/app/lib/api';
import ManagementModal from '@/components/ManagementModal';
import { useModal } from '@/app/context/ModalContext';

interface CategoriesManagerProps {
    isOpen: boolean;
    onClose: () => void;
    onUpdate?: () => void;
}

export default function CategoriesManager({ isOpen, onClose, onUpdate }: CategoriesManagerProps) {
    const { showAlert, showConfirm } = useModal();
    const [categories, setCategories] = useState<Category[]>([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [newName, setNewName] = useState('');
    const [isAdding, setIsAdding] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);

    // Reassign State
    const [reassignData, setReassignData] = useState<{ id: number, name: string, count: number } | null>(null);
    const [targetId, setTargetId] = useState<string>('');
    const [isMerging, setIsMerging] = useState(false);

    const itemsPerPage = 10;

    useEffect(() => {
        if (isOpen) {
            loadCategories();
        }
    }, [isOpen]);

    async function loadCategories() {
        try {
            const res = await fetch(`${API_BASE_URL}/categories`);
            const data = await res.json();
            setCategories(data.sort((a: Category, b: Category) => a.name.localeCompare(b.name)));
        } catch (err) {
            console.error('Failed to load categories', err);
        }
    }

    const filteredCategories = categories.filter(c =>
        c.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const totalPages = Math.ceil(filteredCategories.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedCategories = filteredCategories.slice(startIndex, startIndex + itemsPerPage);

    async function handleAdd() {
        if (!newName.trim()) return;
        try {
            const res = await fetch(`${API_BASE_URL}/categories`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newName.trim() })
            });
            if (!res.ok) throw new Error('Failed to create');
            setNewName('');
            setIsAdding(false);
            await loadCategories();
            if (onUpdate) onUpdate();
        } catch (err) {
            showAlert('Failed to create category', { type: 'error' });
        }
    }

    async function handleEdit(id: number) {
        if (!editName.trim()) return;
        try {
            const res = await fetch(`${API_BASE_URL}/categories/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: editName.trim() })
            });
            if (!res.ok) throw new Error('Failed to update');
            setEditingId(null);
            setEditName('');
            await loadCategories();
            if (onUpdate) onUpdate();
        } catch (err) {
            showAlert('Failed to update category', { type: 'error' });
        }
    }

    async function handleDelete(id: number, name: string) {
        if (!await showConfirm(`Are you sure you want to delete "${name}"?`, { title: 'Delete Category', type: 'warning', confirmText: 'Delete' })) return;
        try {
            const res = await fetch(`${API_BASE_URL}/categories/${id}`, {
                method: 'DELETE'
            });

            if (!res.ok) {
                const data = await res.json();
                // Check if it's a dependency error
                if (res.status === 400 && data.error && data.error.includes("used in")) {
                    const match = data.error.match(/used in (\d+) transactions/);
                    const count = match ? parseInt(match[1]) : 0;
                    setReassignData({ id, name, count });
                    return;
                }
                throw new Error(data.error || 'Failed to delete');
            }

            await loadCategories();
            if (onUpdate) onUpdate();
        } catch (err: any) {
            showAlert(err.message, { type: 'error' });
        }
    }

    async function handleReassign() {
        if (!reassignData || !targetId) return;

        setIsMerging(true);
        try {
            const res = await fetch(`${API_BASE_URL}/categories/${reassignData.id}/merge`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ targetId })
            });

            if (!res.ok) throw new Error('Failed to merge');

            setReassignData(null);
            setTargetId('');
            await loadCategories();
            if (onUpdate) onUpdate();
            showAlert(`Moved transactions and deleted "${reassignData.name}" successfully.`, { type: 'success' });
        } catch (err: any) {
            showAlert('Merge failed: ' + err.message, { type: 'error' });
        } finally {
            setIsMerging(false);
        }
    }

    return (
        <ManagementModal isOpen={isOpen} onClose={onClose} title="Manage Categories">
            {/* Reassign Modal Overlay */}
            {reassignData && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                    <div className="bg-surface border border-border-base rounded-xl p-6 w-full max-w-md shadow-2xl animate-in fade-in zoom-in duration-200">
                        <div className="mb-4">
                            <h3 className="text-xl font-bold text-text-primary mb-2">⚠️ Cannot Delete Category</h3>
                            <p className="text-text-secondary">
                                <span className="font-bold text-white">"{reassignData.name}"</span> is valid in <span className="font-bold text-brand-primary">{reassignData.count} transactions</span>.
                            </p>
                            <p className="text-text-secondary mt-2">
                                Please select where to move these transactions before deleting:
                            </p>
                        </div>

                        <div className="mb-6">
                            <label className="block text-xs uppercase text-text-tertiary font-bold mb-2">Move to</label>
                            <select
                                value={targetId}
                                onChange={(e) => setTargetId(e.target.value)}
                                className="w-full bg-app-bg border border-border-base rounded-lg px-4 py-3 text-text-primary outline-none focus:ring-2 focus:ring-brand-primary/50"
                            >
                                <option value="">Select a category...</option>
                                {categories
                                    .filter(c => c.id !== reassignData.id)
                                    .map(c => (
                                        <option key={c.id} value={c.id}>{c.name}</option>
                                    ))
                                }
                            </select>
                        </div>

                        <div className="flex gap-3 justify-end">
                            <button
                                onClick={() => { setReassignData(null); setTargetId(''); }}
                                className="px-4 py-2 rounded-lg text-text-secondary hover:bg-surface-highlight hover:text-text-primary transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleReassign}
                                disabled={!targetId || isMerging}
                                className="px-4 py-2 rounded-lg bg-brand-primary text-white font-bold hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                            >
                                {isMerging ? 'Moving...' : 'Move & Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Search and Add */}
            <div className="flex gap-4 mb-6">
                <div className="flex-1 relative">
                    <svg className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search categories..."
                        value={searchTerm}
                        onChange={(e) => {
                            setSearchTerm(e.target.value);
                            setCurrentPage(1);
                        }}
                        className="w-full bg-app-bg border border-border-base rounded-lg pl-10 pr-4 py-2.5 text-text-primary focus:ring-2 focus:ring-brand-primary/20 outline-none"
                    />
                </div>
                <button
                    onClick={() => setIsAdding(true)}
                    className="bg-brand-primary hover:bg-brand-hover text-white font-bold px-6 py-2.5 rounded-lg transition-all active:scale-95 flex items-center gap-2"
                >
                    <span className="text-xl">+</span> Add Category
                </button>
            </div>

            {/* Add New Form */}
            {isAdding && (
                <div className="bg-surface-highlight border border-brand-primary/30 rounded-lg p-4 mb-4 flex gap-3">
                    <input
                        type="text"
                        placeholder="Category name..."
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAdd();
                            if (e.key === 'Escape') { setIsAdding(false); setNewName(''); }
                        }}
                        autoFocus
                        className="flex-1 bg-app-bg border border-border-base rounded-lg px-4 py-2 text-text-primary focus:ring-2 focus:ring-brand-primary/20 outline-none"
                    />
                    <button onClick={handleAdd} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg font-medium">
                        Save
                    </button>
                    <button onClick={() => { setIsAdding(false); setNewName(''); }} className="bg-surface border border-border-base hover:bg-surface-highlight text-text-secondary px-4 py-2 rounded-lg font-medium">
                        Cancel
                    </button>
                </div>
            )}

            {/* Table */}
            <div className="bg-surface border border-border-base rounded-lg overflow-hidden">
                <table className="w-full">
                    <thead className="bg-surface-highlight border-b border-border-subtle">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-semibold text-text-tertiary uppercase tracking-wider">Name</th>
                            <th className="px-6 py-3 text-right text-xs font-semibold text-text-tertiary uppercase tracking-wider">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                        {paginatedCategories.map((category) => (
                            <tr key={category.id} className="hover:bg-surface-highlight transition-colors">
                                {editingId === category.id ? (
                                    <>
                                        <td className="px-6 py-4">
                                            <input
                                                type="text"
                                                value={editName}
                                                onChange={(e) => setEditName(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') handleEdit(category.id);
                                                    if (e.key === 'Escape') { setEditingId(null); setEditName(''); }
                                                }}
                                                autoFocus
                                                className="w-full bg-app-bg border border-border-base rounded px-3 py-1.5 text-text-primary focus:ring-2 focus:ring-brand-primary/20 outline-none"
                                            />
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button onClick={() => handleEdit(category.id)} className="text-emerald-600 hover:text-emerald-700 font-medium mr-3">
                                                Save
                                            </button>
                                            <button onClick={() => { setEditingId(null); setEditName(''); }} className="text-text-secondary hover:text-text-primary font-medium">
                                                Cancel
                                            </button>
                                        </td>
                                    </>
                                ) : (
                                    <>
                                        <td className="px-6 py-4 text-text-primary font-medium">{category.name}</td>
                                        <td className="px-6 py-4 text-right">
                                            <button
                                                onClick={() => { setEditingId(category.id); setEditName(category.name); }}
                                                className="text-brand-primary hover:text-brand-hover font-medium mr-4"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDelete(category.id, category.name)}
                                                className="text-rose-600 hover:text-rose-700 font-medium"
                                            >
                                                Delete
                                            </button>
                                        </td>
                                    </>
                                )}
                            </tr>
                        ))}
                        {paginatedCategories.length === 0 && (
                            <tr>
                                <td colSpan={2} className="px-6 py-12 text-center text-text-tertiary">
                                    {searchTerm ? 'No categories found matching your search.' : 'No categories yet. Add one to get started.'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-between items-center mt-4 text-sm text-text-secondary">
                    <div>
                        Showing {startIndex + 1}-{Math.min(startIndex + itemsPerPage, filteredCategories.length)} of {filteredCategories.length} entries
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className="px-3 py-1 rounded border border-border-base hover:bg-surface-highlight disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            ← Previous
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                            <button
                                key={page}
                                onClick={() => setCurrentPage(page)}
                                className={`px-3 py-1 rounded border ${currentPage === page ? 'bg-brand-primary text-white border-brand-primary' : 'border-border-base hover:bg-surface-highlight'}`}
                            >
                                {page}
                            </button>
                        ))}
                        <button
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className="px-3 py-1 rounded border border-border-base hover:bg-surface-highlight disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Next →
                        </button>
                    </div>
                </div>
            )}
        </ManagementModal>
    );
}
