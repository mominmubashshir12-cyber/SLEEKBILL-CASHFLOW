"use client";

import { useState } from "react";
import { useModal } from "@/app/context/ModalContext";
import {
    createCategory,
    deleteCategory,
} from "@/app/actions/settings";

export default function CategoryManager({
    categories,
}: {
    categories: { id: number; name: string }[];
}) {
    const { showConfirm } = useModal();
    const [name, setName] = useState("");

    return (
        <div className="space-y-3">
            <div className="flex gap-2">
                <input
                    className="bg-slate-800 p-2 rounded w-40"
                    placeholder="Category name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />

                <button
                    className="bg-blue-600 px-4 rounded hover:bg-blue-700"
                    onClick={async () => {
                        if (!name) return;
                        await createCategory(name);
                        location.reload();
                    }}
                >
                    Add
                </button>
            </div>

            {categories.map((c) => (
                <div
                    key={c.id}
                    className="flex justify-between bg-slate-700 p-2 rounded"
                >
                    <span>{c.name}</span>
                    <button
                        className="text-red-400 hover:text-red-300"
                        onClick={async () => {
                            if (await showConfirm("Are you sure you want to delete this category?", { title: "Delete Category", type: "warning", confirmText: "Delete" })) {
                                await deleteCategory(c.id);
                                location.reload();
                            }
                        }}
                    >
                        Delete
                    </button>
                </div>
            ))}
        </div>
    );
}
