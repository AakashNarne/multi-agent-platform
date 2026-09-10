import { RoleToggle } from "@/components/admin/role-toggle";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, THead, TBody, TR, TH, TD } from "@/components/ui/table";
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
      {error ? (
        <div
          role="alert"
          className="border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          Couldn&apos;t load users: {error}
        </div>
      ) : null}

      <Card padding="none">
        <Table>
          <THead>
            <TR>
              <TH>Email</TH>
              <TH>Role</TH>
              <TH>Stripe Connect</TH>
              <TH>Joined</TH>
              <TH numeric>Action</TH>
            </TR>
          </THead>
          <TBody>
            {users.length === 0 ? (
              <TR>
                <TD colSpan={5} className="py-10 text-center text-muted">
                  No users.
                </TD>
              </TR>
            ) : (
              users.map((u) => (
                <TR
                  key={u.id}
                  className="transition-colors duration-standard ease-morph hover:bg-foreground/[.02]"
                >
                  <TD>
                    <div>{u.email}</div>
                    <div className="font-mono text-[10px] text-muted">{u.id}</div>
                  </TD>
                  <TD>
                    <Badge variant={u.role === "admin" ? "accent" : "outline"}>
                      {u.role}
                    </Badge>
                  </TD>
                  <TD className="font-mono text-xs text-muted">
                    {u.stripe_connect_account_id ?? "—"}
                  </TD>
                  <TD className="text-xs text-muted">
                    {new Date(u.created_at).toLocaleDateString()}
                  </TD>
                  <TD numeric>
                    <RoleToggle userId={u.id} email={u.email} currentRole={u.role} />
                  </TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
