"use client";

import { useAuth } from "@/app/context/AuthContext";
import { addUser, deleteUser } from "@/app/actions/users";
import { useState } from "react";

export default function UserManagement({ users }: { users: any[] }) {
    const { user } = useAuth();
    console.log("AUTH USER IN USER MANAGEMENT:", user);
    // const [userList, setUsers] = useState(users); // If we want optimistic updates later

    const currentUserId = user ? Number(user.id) : 0;
    const isAdmin = user?.role?.toUpperCase() === "ADMIN";

    return (
        <div className="bg-slate-800/50 p-4 rounded-lg">
            <h3 className="text-md font-bold mb-4 text-slate-300">Manage Users</h3>

            <form
                className="flex gap-2 mb-6"
                onSubmit={async (e) => {
                    e.preventDefault();
                    // if (!isAdmin) return; // Allow submit to test server validation

                    const form = new FormData(e.currentTarget);
                    const username = String(form.get("username"));
                    const password = String(form.get("password"));
                    const role = String(form.get("role")) as "ADMIN" | "USER";

                    if (!username || !password) return;

                    try {
                        await addUser(username, password, role);
                        location.reload();
                    } catch (err: any) {
                        alert(err.message || "Failed to add user");
                    }
                }}
            >
                <input
                    name="username"
                    placeholder="Username"
                    className="bg-slate-700 p-2 rounded text-white"
                    required
                />
                <input
                    name="password"
                    placeholder="Password"
                    className="bg-slate-700 p-2 rounded text-white"
                    required
                />
                <select
                    name="role"
                    className="bg-slate-700 p-2 rounded text-white"
                >
                    <option value="USER">User</option>
                    <option value="ADMIN">Admin</option>
                </select>
                <button
                    type="submit"
                    className="px-4 py-2 rounded text-white bg-blue-600 hover:bg-blue-500"
                >
                    Add
                </button>
            </form>

            <div className="space-y-2">
                {users.map((u: any) => (
                    <div key={u.id} className="flex justify-between items-center bg-slate-800 px-4 py-2 rounded border border-slate-700">
                        <div>
                            <span className="font-medium text-slate-200">{u.username}</span>
                            <span className="ml-2 text-xs text-slate-400">({u.role})</span>
                        </div>

                        {/* Cannot delete self */}
                        {u.id !== currentUserId && (
                            <button
                                onClick={async () => {
                                    // if (!isAdmin) return;
                                    if (!confirm(`Delete user ${u.username}?`)) return;

                                    try {
                                        await deleteUser(u.id);
                                        location.reload();
                                    } catch (e: any) {
                                        alert(e.message);
                                    }
                                }}
                                className="text-sm text-red-400 hover:text-red-300"
                            >
                                Delete
                            </button>
                        )}
                        {u.id === currentUserId && (
                            <span className="text-xs text-slate-500 italic">You</span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
