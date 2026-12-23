import { WalletView, type WalletLedgerRow } from "@/components/user/wallet-view";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function UserWalletPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [{ data: rows }, { data: subs }] = await Promise.all([
    supabase
      .from("wallet_transactions")
      .select("id, submission_id, amount, type, note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_submissions")
      .select("id, task_id, status")
      .eq("user_id", user.id),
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

  const balance = transactions.reduce((sum, t) => sum + t.amount, 0);

  return (
    <WalletView
      balance={balance}
      coinsInReview={coinsInReview}
      transactions={transactions}
    />
  );
}
