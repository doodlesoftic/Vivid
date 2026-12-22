import { WalletView } from "@/components/user/wallet-view";
import { requireApprovedUser } from "@/lib/auth";
import { getUserBalance, readDb } from "@/lib/db";

export default async function UserWalletPage() {
  const user = await requireApprovedUser();
  const db = readDb();

  const transactions = db.walletTransactions.filter((t) => t.userId === user.id);
  const balance = getUserBalance(db, user.id);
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
