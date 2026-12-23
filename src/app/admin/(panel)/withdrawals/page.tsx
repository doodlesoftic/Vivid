import {
  WithdrawalsManager,
  type AdminWithdrawalItem,
} from "@/components/admin/withdrawals-manager";
import { requireAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminWithdrawalsPage() {
  await requireAdminUser();
  const supabase = await createClient();

  const [{ data: requests }, { data: profiles }] = await Promise.all([
    supabase
      .from("withdrawal_requests")
      .select("id, user_id, amount, upi_id, status, admin_note, created_at, reviewed_at")
      .order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, full_name, email"),
  ]);

  const userMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  const items: AdminWithdrawalItem[] = (requests ?? []).map((r) => {
    const u = userMap.get(r.user_id);
    return {
      id: r.id,
      userName: u?.full_name || "User",
      userEmail: u?.email || "",
      amount: Number(r.amount || 0),
      upiId: r.upi_id,
      status: r.status as AdminWithdrawalItem["status"],
      adminNote: r.admin_note,
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at,
    };
  });

  return <WithdrawalsManager items={items} />;
}
