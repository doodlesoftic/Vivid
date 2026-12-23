import { AdminDashboardClient } from "@/components/admin/admin-dashboard-client";
import { requireAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminDashboardPage() {
  await requireAdminUser();
  const supabase = await createClient();

  const [usersRes, tasksRes, subsRes, txnsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, status, created_at")
      .eq("role", "user")
      .order("created_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, title, status, coin_reward, max_completions, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("task_submissions")
      .select("id, task_id, user_id, status, reject_reason, started_at, submitted_at, reviewed_at")
      .order("started_at", { ascending: false }),
    supabase
      .from("wallet_transactions")
      .select("id, user_id, submission_id, amount, type, created_at")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <AdminDashboardClient
      initialUsers={usersRes.data ?? []}
      initialTasks={tasksRes.data ?? []}
      initialSubmissions={subsRes.data ?? []}
      initialTransactions={txnsRes.data ?? []}
      initialErrors={{
        users: usersRes.error?.message ?? null,
        tasks: tasksRes.error?.message ?? null,
        submissions: subsRes.error?.message ?? null,
        transactions: txnsRes.error?.message ?? null,
      }}
    />
  );
}
