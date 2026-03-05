"use server";

import { API_BASE_URL } from "@/app/lib/api";

async function getOrCreate(endpoint: string, name: string) {
    if (!name) return null;
    try {
        // 1. Fetch all
        // efficient enough for small lists, ideally backend supports ?name=X
        const res = await fetch(`${API_BASE_URL}/${endpoint}`);
        const list = await res.json();
        const existing = list.find((item: any) => item.name.toLowerCase() === name.trim().toLowerCase());

        if (existing) return existing.id;

        // 2. Create if missing
        const createRes = await fetch(`${API_BASE_URL}/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: name.trim() })
        });
        const newItem = await createRes.json();
        return newItem.id;
    } catch (e) {
        console.error(`Failed to resolve ${endpoint}:`, e);
        return null;
    }
}

export const submitTransaction = async (formData: FormData, userId: number, force?: boolean) => {
    try {
        const date = formData.get('date') as string;
        const amount = parseFloat(formData.get('amount') as string);
        const txTypeId = formData.get('txTypeId') as string;
        const personName = formData.get('person') as string;
        const categoryName = formData.get('category') as string;
        const note = formData.get('note') as string;

        const isRecurring = formData.get('isRecurring') === 'on';
        const frequency = formData.get('frequency') as string;

        // Validation
        if (!date || isNaN(amount) || !txTypeId) {
            return { error: 'Missing required fields' };
        }

        // Resolve names to IDs
        const personId = await getOrCreate('persons', personName);
        const categoryId = await getOrCreate('categories', categoryName);

        const payload: any = {
            date,
            amount,
            txTypeId,
            personId,
            categoryId,
            note,
            userId
        };

        // If force is true, add it to bypass duplicate check
        if (force) {
            payload.force = true;
        }

        // 1. Create Transaction
        const res = await fetch(`${API_BASE_URL}/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!res.ok) {
            const err = await res.json();

            // Handle duplicate transaction response
            if (res.status === 409 && err.error === 'DUPLICATE_TRANSACTION') {
                return {
                    duplicate: true,
                    message: err.message,
                    existingTransaction: err.existingTransaction
                };
            }

            return { error: err.error || 'Failed to save transaction' };
        }

        // 2. Create Recurring Schedule if requested
        if (isRecurring && frequency) {
            // Calculate next run
            const nextRun = new Date(date);
            if (frequency === 'DAILY') nextRun.setDate(nextRun.getDate() + 1);
            if (frequency === 'WEEKLY') nextRun.setDate(nextRun.getDate() + 7);
            if (frequency === 'MONTHLY') nextRun.setMonth(nextRun.getMonth() + 1);

            const recurringPayload = {
                ...payload,
                frequency,
                nextRun: nextRun.toISOString()
            };

            await fetch(`${API_BASE_URL}/recurring`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(recurringPayload)
            });
        }

        return { success: true };
    } catch (e: any) {
        console.error("Submission error:", e);
        return { error: e.message || 'Unknown error' };
    }
};
