"use client";

import { useState } from "react";
import { useModal } from "@/app/context/ModalContext";
import {
    createTxType,
    deleteTxType,
} from "@/app/actions/settings";

export default function TxTypeManager({
    types,
}: {
    types: { id: number; name: string; direction: string }[];
}) {
    const { showConfirm } = useModal();
    const [name, setName] = useState("");
    const [direction, setDirection] = useState<"IN" | "OUT">("IN");

    return (
        <div className="space-y-3">
            <div className="flex gap-2">
                <input
                    className="bg-slate-800 p-2 rounded w-40"
                    placeholder="Type name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />

                <select
                    className="bg-slate-800 p-2 rounded"
                    value={direction}
                    onChange={(e) => setDirection(e.target.value as any)}
                >
                    <option value="IN">IN</option>
                    <option value="OUT">OUT</option>
                </select>

                <button
                    className="bg-blue-600 px-4 rounded hover:bg-blue-700"
                    onClick={async () => {
                        if (!name) return;
                        await createTxType(name, direction);
                        location.reload();
                    }}
                >
                    Add
                </button>
            </div>

            {types.map((t) => (
                <div
                    key={t.id}
                    className="flex justify-between bg-slate-700 p-2 rounded"
                >
                    <span>
                        {t.name} — {t.direction}
                    </span>
                    <button
                        className="text-red-400 hover:text-red-300"
                        onClick={async () => {
                            if (await showConfirm("Are you sure you want to delete this transaction type?", { title: "Delete Type", type: "warning", confirmText: "Delete" })) {
                                await deleteTxType(t.id);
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
