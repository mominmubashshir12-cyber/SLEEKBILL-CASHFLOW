"use client";

import { useAuth } from "@/app/context/AuthContext";
import { useRouter } from "next/navigation";

// Since we cannot import prisma in client component, we need robust actions.
// Ideally, category creation should also be a robust action. 
// For now, I'll inline the logic but we need to be careful about imports.
// Wait, `prisma` cannot be used in client components. The original page code used prisma directly in the action closure.
// We must move that logic into an action or keep the form logic minimal.
// The best approach: The form calls a SERVER ACTION wrapper that handles the logic, but accepts userId.
// Or we update createTransaction to handle the upserts?
// Actually, `getOrCreatePerson` is likely a server action. 
// We need a server action for categoryupsert too if we want to do it from here. 
// However, looking at the previous code, it was doing `prisma.category.upsert` inside the form action.
// We should create a helper server action for this or move logic to `createTransaction`.

// Let's modify createTransaction (or a wrapper) to handle string inputs? 
// No, let's keep it simple. We will create a new Server Action for the form submission that takes the raw form data AND the userId.

import { submitTransaction } from "@/app/actions/formHelpers";

export default function TransactionForm({
    txTypes,
    persons,
    categories
}: {
    txTypes: any[],
    persons: any[],
    categories: any[]
}) {
    const { user } = useAuth();
    const router = useRouter();

    if (!user) return null; // Should not happen due to guard

    return (
        <form
            className="bg-slate-800 p-4 rounded mb-6 grid grid-cols-2 gap-4"
            action={async (formData) => {
                const res = await submitTransaction(formData, Number(user.id));

                if (res?.error) {
                    alert(res.error);
                } else {
                    // We need to refresh to see the new transaction
                    location.reload();
                }
            }}
        >
            <input
                name="date"
                type="date"
                defaultValue={new Date().toISOString().split("T")[0]}
                className="p-2 rounded bg-slate-700 col-span-2 text-white"
                required
            />

            <input
                name="amount"
                type="number"
                placeholder="Amount"
                className="p-2 rounded bg-slate-700 text-white"
                required
            />

            <select name="txTypeId" className="p-2 rounded bg-slate-700 text-white" required defaultValue="">
                <option value="" disabled>
                    Select type
                </option>
                {txTypes.map((t: any) => (
                    <option key={t.id} value={t.id}>
                        {t.name} ({t.direction})
                    </option>
                ))}
            </select>

            <input
                name="person"
                list="persons"
                placeholder="Select or type person name"
                className="p-2 rounded bg-slate-700 col-span-2 text-white"
            />

            <datalist id="persons">
                {persons.map((p) => (
                    <option key={p.id} value={p.name} />
                ))}
            </datalist>

            <input
                name="category"
                list="categories"
                placeholder="Select or type category"
                className="p-2 rounded bg-slate-700 col-span-2 text-white"
            />

            <datalist id="categories">
                {categories.map((c) => (
                    <option key={c.id} value={c.name} />
                ))}
            </datalist>

            <input
                name="note"
                placeholder="Note (optional)"
                className="p-2 rounded bg-slate-700 col-span-2 text-white"
            />

            <button className="bg-blue-600 hover:bg-blue-700 col-span-2 py-2 rounded text-white font-bold">
                Add Transaction
            </button>
        </form>
    );
}
