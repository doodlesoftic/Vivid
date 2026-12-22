import { WalletView } from "@/components/user/wallet-view";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { WalletTransactionRecord } from "@/lib/types";

export default async function UserWalletPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("wallet_transactions")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const transactions: WalletTransactionRecord[] = (rows ?? []).map((t) => ({
    id: t.id,
    userId: t.user_id,
    submissionId: t.submission_id,
    taskTitle: null,
    amount: Number(t.amount || 0),
    type: t.type as WalletTransactionRecord["type"],
    note: t.note,
    createdAt: t.created_at,
  }));

  const balance = transactions.reduce((sum, t) => sum + t.amount, 0);
  const totalEarned = transactions
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <WalletView
      balance={balance}
      totalEarned={totalEarned}
      transactions={transactions}
    />
  );
}
