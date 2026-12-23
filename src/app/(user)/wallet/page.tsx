import {
  WalletView,
  type WalletLedgerRow,
  type WithdrawalRow,
} from "@/components/user/wallet-view";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function UserWalletPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [{ data: rows }, { data: subs }, { data: withdrawalsData }] = await Promise.all([
    supabase
      .from("wallet_transactions")
      .select("id, submission_id, amount, type, note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_submissions")
      .select("id, task_id, status")
      .eq("user_id", user.id),
    supabase
      .from("withdrawal_requests")
      .select("id, amount, upi_id, status, admin_note, created_at, reviewed_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const taskIds = Array.from(new Set((subs ?? []).map((s) => s.task_id)));
  const { data: tasks } = taskIds.length
    ? await supabase.from("tasks").select("id, title, coin_reward").in("id", taskIds)
    : { data: [] as Array<{ id: string; title: string; coin_reward: number }> };

  const taskMap = new Map((tasks ?? []).map((t) => [t.id, t]));
  const subToTaskMap = new Map((subs ?? []).map((s) => [s.id, s.task_id]));

  const coinsInReview = (subs ?? [])
    .filter((s) => s.status === "under_review")
    .reduce((sum, s) => sum + Number(taskMap.get(s.task_id)?.coin_reward || 0), 0);

  const transactions: WalletLedgerRow[] = (rows ?? []).map((t) => {
    const taskId = t.submission_id ? (subToTaskMap.get(t.submission_id) ?? null) : null;
    const taskTitle = taskId ? (taskMap.get(taskId)?.title ?? null) : null;
    return {
      id: t.id,
      taskId,
      taskTitle,
      amount: Number(t.amount || 0),
      type: t.type as WalletLedgerRow["type"],
      note: t.note,
      createdAt: t.created_at,
    };
  });

  const withdrawals: WithdrawalRow[] = (withdrawalsData ?? []).map((w) => ({
    id: w.id,
    amount: Number(w.amount || 0),
    upiId: w.upi_id,
    status: w.status as WithdrawalRow["status"],
    adminNote: w.admin_note,
    createdAt: w.created_at,
    reviewedAt: w.reviewed_at,
  }));

  const balance = transactions.reduce((sum, t) => sum + t.amount, 0);

  return (
    <WalletView
      balance={balance}
      coinsInReview={coinsInReview}
      userUpiId={user.upiId}
      withdrawals={withdrawals}
      transactions={transactions}
    />
  );
}
