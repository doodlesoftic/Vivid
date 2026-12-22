import { UsersManager } from "@/components/admin/users-manager";
import { readDb, toPublicProfile } from "@/lib/db";

export default function AdminUsersPage() {
  const db = readDb();
  const users = db.profiles
    .filter((p) => p.role === "user")
    .map((p) => toPublicProfile(db, p));

  return <UsersManager users={users} />;
}
