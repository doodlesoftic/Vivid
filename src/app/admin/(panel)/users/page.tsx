import { UsersManager } from "@/components/admin/users-manager";
import type { PublicProfile } from "@/lib/auth";
import type { AccountStatus, UserRole } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default async function AdminUsersPage() {
  const supabase = await createClient();

  const [{ data: profiles }, { data: txns }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, email, role, status, status_reason, created_at")
      .eq("role", "user")
      .order("created_at", { ascending: false }),
    supabase.from("wallet_transactions").select("user_id, amount"),
  ]);

  const balanceMap = new Map<string, number>();
  for (const txn of txns ?? []) {
    balanceMap.set(txn.user_id, (balanceMap.get(txn.user_id) || 0) + Number(txn.amount || 0));
  }

  const users: PublicProfile[] = (profiles ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name,
    phone: p.phone,
    email: p.email,
    role: p.role as UserRole,
    status: p.status as AccountStatus,
    statusReason: p.status_reason,
    createdAt: p.created_at,
    balance: balanceMap.get(p.id) || 0,
  }));

  return <UsersManager users={users} />;
}
