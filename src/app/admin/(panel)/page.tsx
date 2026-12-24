import { Suspense } from "react";
import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import { requireAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminDashboardPage() {
  await requireAdminUser();
  const supabase = await createClient();

  const [usersRes, tasksRes, subsRes, txnsRes, withdrawalsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, status, created_at")
      .eq("role", "user")
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, title, status, coin_reward, max_completions, ends_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("task_submissions")
      .select(
        "id, task_id, user_id, status, proof_path, proof_text, reject_reason, started_at, submitted_at, reviewed_at"
      )
      .order("started_at", { ascending: false }),
    supabase
      .from("wallet_transactions")
      .select("id, user_id, submission_id, amount, type, note, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("withdrawal_requests")
      .select("id, user_id, amount, upi_id, status, admin_note, created_at, reviewed_at")
      .order("created_at", { ascending: false }),
  ]);

  const serverNowMs = new Date().getTime();

  return (
    <Suspense>
      <AdminDashboardClient
        initialUsers={usersRes.data ?? []}
        initialTasks={tasksRes.data ?? []}
        initialSubmissions={subsRes.data ?? []}
        initialTransactions={txnsRes.data ?? []}
        initialWithdrawals={withdrawalsRes.data ?? []}
        serverNowMs={serverNowMs}
        initialErrors={{
          users: usersRes.error?.message ?? null,
          tasks: tasksRes.error?.message ?? null,
          submissions: subsRes.error?.message ?? null,
          transactions: txnsRes.error?.message ?? null,
          withdrawals: withdrawalsRes.error?.message ?? null,
        }}
      />
    </Suspense>
  );
}
