import { RoleToggle } from "@/components/admin/role-toggle";
import { Badge } from "@/components/ui/badge";
import { adminFetch, type AdminUser } from "@/lib/admin";

export default async function AdminUsersPage(): Promise<React.ReactElement> {
  let users: AdminUser[] = [];
  let error: string | null = null;
  try {
    users = await adminFetch<AdminUser[]>("/api/v1/admin/users");
  } catch (err) {
    error = err instanceof Error ? err.message : "failed";
  }

  return (
    <div className="space-y-5">
      {error && (
        <div className="rounded border border-destructive/30 bg-destructive/5 p-4 text-sm">
          Couldn&apos;t load users: {error}
        </div>
      )}

      <div className="rounded-lg border border-foreground/10 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-foreground/5 text-xs uppercase tracking-widest text-foreground/50">
            <tr>
              <th className="text-left px-4 py-3">Email</th>
              <th className="text-left px-4 py-3">Role</th>
              <th className="text-left px-4 py-3">Stripe Connect</th>
              <th className="text-left px-4 py-3">Joined</th>
              <th className="text-right px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-foreground/50">
                  No users.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr
                  key={u.id}
                  className="border-t border-foreground/10 hover:bg-foreground/[.02]"
                >
                  <td className="px-4 py-3">
                    <div>{u.email}</div>
                    <div className="text-[10px] text-foreground/40 font-mono">
                      {u.id}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.role === "admin" ? "accent" : "outline"}>
                      {u.role}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-foreground/60">
                    {u.stripe_connect_account_id ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-foreground/60">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <RoleToggle
                      userId={u.id}
                      email={u.email}
                      currentRole={u.role}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
