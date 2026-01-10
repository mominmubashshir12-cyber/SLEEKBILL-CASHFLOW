import { prisma } from "@/lib/db";
// RequireAuth is handled by layout now
// import RequireAuth from "@/components/RequireAuth"; 

export default async function ActivityLogPage() {
    const logs = await (prisma as any).activityLog.findMany({
        orderBy: { createdAt: "desc" },
        include: { user: true },
    });

    return (
        <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-6">Activity Logs</h1>

            <div className="bg-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left text-sm text-slate-300">
                    <thead className="bg-slate-900 text-slate-100 uppercase text-xs">
                        <tr>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">User</th>
                            <th className="px-4 py-3">Action</th>
                            <th className="px-4 py-3">Description</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                        {logs.map((log: any) => (
                            <tr key={log.id} className="hover:bg-slate-700/50">
                                <td className="px-4 py-3 whitespace-nowrap">
                                    {new Date(log.createdAt).toLocaleString("en-IN", {
                                        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
                                    })}
                                </td>
                                <td className="px-4 py-3 font-medium text-white">{log.user?.username || "Unknown"}</td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded text-xs font-bold 
                    ${log.action === "CREATE" ? "bg-green-900 text-green-300" :
                                            log.action === "DELETE" ? "bg-red-900 text-red-300" :
                                                "bg-blue-900 text-blue-300"}`}>
                                        {log.action}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    {log.entity} #{log.entityId}
                                </td>
                            </tr>
                        ))}
                        {logs.length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">No activity recorded yet.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
