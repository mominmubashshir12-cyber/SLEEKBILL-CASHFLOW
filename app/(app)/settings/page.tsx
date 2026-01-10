import { listTxTypes, listCategories } from "@/app/actions/settings";
import { getUsers } from "@/app/actions/users";
import TxTypeManager from "./TxTypeManager";
import CategoryManager from "./CategoryManager";
import UserManagement from "./UserManagement";

// import RequireAuth from "@/components/RequireAuth"; // We removed this component? Wait. The file still had it imported.

export default async function SettingsPage() {
    const txTypes = await listTxTypes();
    const categories = await listCategories();
    const users = await getUsers();

    return (
        <div className="p-6 space-y-10">
            <h1 className="text-2xl font-bold">Settings</h1>

            <section>
                <h2 className="text-lg font-semibold mb-3">
                    Transaction Types
                </h2>
                <TxTypeManager types={txTypes as any} />
            </section>

            <section>
                <h2 className="text-lg font-semibold mb-3">
                    Categories
                </h2>
                <CategoryManager categories={categories} />
            </section>

            <section>
                <h2 className="text-lg font-semibold mb-2 mt-10">Users</h2>
                {/* Only admins will see content inside, but we pass data here */}
                <UserManagement users={users} />
            </section>

            <div className="pt-4 border-t border-slate-700">
                <a href="/settings/activity" className="text-blue-400 hover:underline">View Activity Logs →</a>
            </div>
        </div>
    );
}
