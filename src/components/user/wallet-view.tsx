"use client";

import { useMemo, useState } from "react";
import { Coins, Wallet } from "lucide-react";
import { CoinCounter } from "@/components/shared/coin-counter";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { WalletTransactionRecord } from "@/lib/types";
import { formatCoins, formatDateTime } from "@/lib/utils";

export function WalletView({
  balance,
  totalEarned,
  transactions,
}: {
  balance: number;
  totalEarned: number;
  transactions: WalletTransactionRecord[];
}) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filtered = useMemo(() => {
    return transactions.filter((txn) => {
      const day = txn.createdAt.slice(0, 10);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [transactions, fromDate, toDate]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet"
        description="Your live coin balance is always calculated from your verified transaction ledger."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="flex flex-col justify-between gap-4 border-aegean bg-aegean p-6 text-white sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14px] font-semibold text-white/90">Available coin balance</span>
            <Badge variant="accent">
              <Coins aria-hidden="true" />
              Verified
            </Badge>
          </div>
          <CoinCounter value={balance} className="text-white" />
          <p className="text-[13px] text-white/85">
            Coins are credited after an admin approves your task proof.
          </p>
        </Card>

        <StatCard
          label="Total earned"
          value={totalEarned}
          helperText="Lifetime credited coins"
          tone="success"
          icon={<Wallet className="h-5 w-5" />}
        />
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="wallet-from">From date</Label>
            <Input
              id="wallet-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wallet-to">To date</Label>
            <Input
              id="wallet-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="Complete tasks and get them approved to see coin transactions here."
          icon={<Coins className="h-8 w-8" />}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-[14px]">
              <thead className="border-b border-border-subtle bg-linen-subtle/50 text-[12px] font-bold uppercase tracking-wide text-muted-text">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Task / Note</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((txn) => (
                  <tr key={txn.id}>
                    <td className="px-5 py-3.5 text-muted-text">
                      {formatDateTime(txn.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">{txn.taskTitle || txn.note}</p>
                      {txn.taskTitle && (
                        <p className="text-[12px] text-muted-text">{txn.note}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={txn.amount >= 0 ? "success" : "error"}>
                        {txn.type === "task_reward"
                          ? "Task reward"
                          : txn.type === "admin_credit"
                            ? "Admin credit"
                            : "Admin deduct"}
                      </Badge>
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right font-bold tabular-nums ${
                        txn.amount >= 0 ? "text-aegean-dark" : "text-ink"
                      }`}
                    >
                      {txn.amount >= 0 ? "+" : ""}
                      {formatCoins(txn.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
