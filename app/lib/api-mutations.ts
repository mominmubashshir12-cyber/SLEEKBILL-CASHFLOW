import { API_BASE_URL } from './api';

export interface TransactionInput {
    date: string; // ISO date string
    amount: number;
    txTypeId: number;
    categoryId?: number | null;
    personId?: number | null;
    note?: string | null;
    userId?: number;
    force?: boolean; // Added to bypass duplicate check
}

async function handleResponse(res: Response) {
    if (!res.ok) {
        // Special handling for 409 Duplicate Transaction
        if (res.status === 409) {
            try {
                const errData = await res.json();
                if (errData.error === 'DUPLICATE_TRANSACTION') {
                    return errData; // Return the full duplicate payload to let the UI handle it
                }
            } catch (e) { }
        }

        let errMsg = 'API Error';
        try {
            const errData = await res.json();
            errMsg = errData.error || errMsg;
        } catch (e) { }
        throw new Error(errMsg);
    }
    return res.json();
}

export async function createTransaction(data: TransactionInput) {
    const res = await fetch(`${API_BASE_URL}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    return handleResponse(res);
}

export async function updateTransaction(id: number, data: TransactionInput) {
    const res = await fetch(`${API_BASE_URL}/transactions/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    return handleResponse(res);
}

export async function deleteTransaction(id: number) {
    const res = await fetch(`${API_BASE_URL}/transactions/${id}`, {
        method: 'DELETE',
    });
    return handleResponse(res);
}

export async function openLedger() {
    const res = await fetch(`${API_BASE_URL}/ledger/open`, { method: 'POST' });
    return handleResponse(res);
}

export async function closeLedger() {
    const res = await fetch(`${API_BASE_URL}/ledger/close`, { method: 'POST' });
    return handleResponse(res);
}


export async function createTxType(name: string, direction: 'IN' | 'OUT') {
    const res = await fetch(`${API_BASE_URL}/tx-types`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, direction }),
    });
    return handleResponse(res);
}

export async function deleteTxType(id: number) {
    const res = await fetch(`${API_BASE_URL}/tx-types/${id}`, { method: 'DELETE' });
    return handleResponse(res);
}

export async function createCategory(name: string) {
    const res = await fetch(`${API_BASE_URL}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
    });
    return handleResponse(res);
}

export async function deleteCategory(id: number) {
    const res = await fetch(`${API_BASE_URL}/categories/${id}`, { method: 'DELETE' });
    return handleResponse(res);
}

export async function createPerson(name: string) {
    const res = await fetch(`${API_BASE_URL}/persons`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
    });
    return handleResponse(res);
}

export async function deletePerson(id: number) {
    const res = await fetch(`${API_BASE_URL}/persons/${id}`, { method: 'DELETE' });
    return handleResponse(res);
}

export async function updateCategory(id: number, name: string) {
    const res = await fetch(`${API_BASE_URL}/categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
    });
    return handleResponse(res);
}

export async function updatePerson(id: number, name: string) {
    const res = await fetch(`${API_BASE_URL}/persons/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
    });
    return handleResponse(res);
}

// Users
export async function createUser(data: { username: string; password?: string; role: string }) {
    const res = await fetch(`${API_BASE_URL}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    return handleResponse(res);
}

export async function deleteUser(id: number) {
    const res = await fetch(`${API_BASE_URL}/users/${id}`, { method: 'DELETE' });
    return handleResponse(res);
}
