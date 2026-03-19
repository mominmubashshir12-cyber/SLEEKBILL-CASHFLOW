"use client";
import { toast } from "sonner";

import { useState, useEffect } from "react";
import { Shield, UserPlus, Trash2, Key } from "lucide-react";

interface User {
    id: number;
    username: string;
    role: string;
}

export default function UserManagement() {
    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAddModal, setShowAddModal] = useState(false);
    const [newUsername, setNewUsername] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newRole, setNewRole] = useState("user");

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        try {
            const response = await fetch("http://localhost:3456/api/users");
            const data = await response.json();
            setUsers(data);
        } catch (error) {
            console.error("Failed to fetch users:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const response = await fetch("http://localhost:3456/api/users", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: newUsername,
                    password: newPassword,
                    role: newRole
                })
            });

            if (response.ok) {
                toast( "User created successfully!" );
                setShowAddModal(false);
                setNewUsername("");
                setNewPassword("");
                setNewRole("user");
                fetchUsers();
            } else {
                toast( "Failed to create user" );
            }
        } catch (error) {
            console.error("Error creating user:", error);
            toast( "Error creating user" );
        }
    };

    const handleDeleteUser = async (userId: number) => {
        if (!confirm("Are you sure you want to delete this user?")) return;

        try {
            const response = await fetch(`http://localhost:3456/api/users/${userId}`, {
                method: "DELETE"
            });

            if (response.ok) {
                toast( "User deleted successfully!" );
                fetchUsers();
            } else {
                toast.error("Failed to delete user");
            }
        } catch (error) {
            console.error("Error deleting user:", error);
            toast( "Error deleting user" );
        }
    };

    if (loading) {
        return <div className="text-text-secondary">Loading users...</div>;
    }

    return (
        <div className="space-y-4">
            {/* Add User Button */}
            <button
                onClick={() => setShowAddModal(true)}
                className="bg-brand-primary hover:bg-brand-hover text-white font-medium px-4 py-2 rounded-lg transition-all active:scale-95 flex items-center gap-2"
            >
                <UserPlus className="w-4 h-4" />
                Add New User
            </button>

            {/* Users List */}
            <div className="space-y-3">
                {users.length === 0 ? (
                    <p className="text-text-secondary text-sm">No users found</p>
                ) : (
                    users.map((user) => (
                        <div
                            key={user.id}
                            className="flex items-center justify-between p-4 bg-surface-highlight rounded-lg border border-border-base hover:border-brand-primary/30 transition-all"
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-brand-primary/10 flex items-center justify-center">
                                    <span className="text-brand-primary font-bold text-sm">
                                        {user.username.substring(0, 2).toUpperCase()}
                                    </span>
                                </div>
                                <div>
                                    <div className="font-semibold text-text-primary">{user.username}</div>
                                    <div className="flex items-center gap-2 mt-1">
                                        <Shield className={`w-3 h-3 ${user.role === 'admin' ? 'text-purple-500' : 'text-blue-500'}`} />
                                        <span className={`text-xs font-medium uppercase ${user.role === 'admin' ? 'text-purple-500' : 'text-blue-500'}`}>
                                            {user.role}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={() => handleDeleteUser(user.id)}
                                className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg transition-all"
                                title="Delete User"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))
                )}
            </div>

            {/* Add User Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-surface rounded-xl border border-border-base p-6 max-w-md w-full">
                        <h3 className="text-xl font-bold text-text-primary mb-4">Add New User</h3>
                        <form onSubmit={handleAddUser} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-text-secondary mb-2">
                                    Username
                                </label>
                                <input
                                    type="text"
                                    value={newUsername}
                                    onChange={(e) => setNewUsername(e.target.value)}
                                    required
                                    className="w-full px-4 py-2 bg-surface-highlight border border-border-base rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                                    placeholder="Enter username"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-text-secondary mb-2">
                                    Password
                                </label>
                                <input
                                    type="password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    required
                                    className="w-full px-4 py-2 bg-surface-highlight border border-border-base rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                                    placeholder="Enter password"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-text-secondary mb-2">
                                    Role
                                </label>
                                <select
                                    value={newRole}
                                    onChange={(e) => setNewRole(e.target.value)}
                                    className="w-full px-4 py-2 bg-surface-highlight border border-border-base rounded-lg text-text-primary focus:outline-none focus:border-brand-primary"
                                >
                                    <option value="user">User</option>
                                    <option value="admin">Admin</option>
                                </select>
                            </div>
                            <div className="flex gap-3 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setShowAddModal(false)}
                                    className="flex-1 px-4 py-2 bg-surface-highlight hover:bg-surface-hover text-text-primary font-medium rounded-lg transition-all"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-brand-primary hover:bg-brand-hover text-white font-medium rounded-lg transition-all"
                                >
                                    Add User
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
