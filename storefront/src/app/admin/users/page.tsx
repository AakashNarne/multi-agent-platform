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
    <div>
      {error ? (
        <div
          role="alert"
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
                <TD colSpan={5}>
                  No users.
                </TD>
              </TR>
            ) : (
              users.map((u) => (
                <TR
                  key={u.id}
                >
                  <TD>
                    <div>{u.email}</div>
                    <div>{u.id}</div>
                  </TD>
                  <TD>
                    <Badge>
                      {u.role}
                    </Badge>
                  </TD>
                  <TD>
                    {u.stripe_connect_account_id ?? "—"}
                  </TD>
                  <TD>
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
