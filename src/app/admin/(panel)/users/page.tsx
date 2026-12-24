import { Suspense } from "react";
import {
  UsersManager,
  type AdminUserSubmission,
  type AdminUserTransaction,
  type AdminUserWithdrawal,
} from "@/components/admin/users-manager";
import { requireAdminUser, type PublicProfile } from "@/lib/auth";
import type { AccountStatus, SubmissionStatus, UserRole } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default async function AdminUsersPage() {
  await requireAdminUser();
  const supabase = await createClient();

  const [profilesRes, txnsRes, subsRes, tasksRes, withdrawalsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, email, upi_id, role, status, status_reason, created_at")
      .eq("role", "user")
      .order("created_at", { ascending: false }),
    supabase
      .from("wallet_transactions")
      .select("id, user_id, amount, type, note, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("task_submissions")
      .select("id, task_id, user_id, status, reject_reason, started_at, submitted_at, reviewed_at")
      .order("started_at", { ascending: false }),
    supabase.from("tasks").select("id, title, coin_reward"),
    supabase
      .from("withdrawal_requests")
      .select("id, user_id, amount, upi_id, status, admin_note, created_at, reviewed_at")
      .order("created_at", { ascending: false }),
  ]);

  const initialError =
    profilesRes.error?.message ||
    txnsRes.error?.message ||
    subsRes.error?.message ||
    tasksRes.error?.message ||
    withdrawalsRes.error?.message ||
    null;

  const balanceMap = new Map<string, number>();
  const txns: AdminUserTransaction[] = (txnsRes.data ?? []).map((t) => {
    const amount = Number(t.amount || 0);
    balanceMap.set(t.user_id, (balanceMap.get(t.user_id) || 0) + amount);
    return {
      id: t.id,
      userId: t.user_id,
      amount,
      type: t.type,
      note: t.note,
      createdAt: t.created_at,
    };
  });

  const taskMap = new Map((tasksRes.data ?? []).map((t) => [t.id, t]));

  const submissions: AdminUserSubmission[] = (subsRes.data ?? []).map((s) => {
    const task = taskMap.get(s.task_id);
    return {
      id: s.id,
      userId: s.user_id,
      taskTitle: task?.title || "Task",
      coinReward: Number(task?.coin_reward || 0),
      status: s.status as SubmissionStatus,
      rejectReason: s.reject_reason,
      startedAt: s.started_at,
      submittedAt: s.submitted_at,
      reviewedAt: s.reviewed_at,
    };
  });

  const withdrawals: AdminUserWithdrawal[] = (withdrawalsRes.data ?? []).map((w) => ({
    id: w.id,
    userId: w.user_id,
    amount: Number(w.amount || 0),
    upiId: w.upi_id,
    status: w.status as AdminUserWithdrawal["status"],
    adminNote: w.admin_note,
    createdAt: w.created_at,
    reviewedAt: w.reviewed_at,
  }));

  const users: PublicProfile[] = (profilesRes.data ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name,
    phone: p.phone,
    email: p.email,
    upiId: p.upi_id ?? null,
    role: p.role as UserRole,
    status: p.status as AccountStatus,
    statusReason: p.status_reason,
    createdAt: p.created_at,
    balance: balanceMap.get(p.id) || 0,
  }));

  const serverNowMs = new Date().getTime();

  return (
    <Suspense>
      <UsersManager
        initialUsers={users}
        initialTransactions={txns}
        initialSubmissions={submissions}
        initialWithdrawals={withdrawals}
        serverNowMs={serverNowMs}
        initialError={initialError}
      />
    </Suspense>
  );
}
