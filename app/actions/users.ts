import { createUser, deleteUser as apiDeleteUser } from "@/app/lib/api-mutations";
import { fetchUsers } from "@/app/lib/api";

export const addUser = async (username: string, password: string, role: string) => {
    return createUser({ username, password, role });
};

export const deleteUser = async (id: number) => {
    return apiDeleteUser(id);
};

export const getUsers = async () => {
    return fetchUsers();
};

export const updateUser = async (...args: any[]) => {
    console.warn("updateUser not implemented");
    return {} as any;
};
