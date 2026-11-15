import { NavBar } from "@/components/nav-bar";
import { getAdminSession } from "@/lib/admin";

export async function Nav(): Promise<React.ReactElement> {
  // getAdminSession does NOT throw and returns null for non-admins.
  // The DB stays out of this code path entirely.
  const admin = await getAdminSession();

  return <NavBar admin={admin !== null} />;
}
