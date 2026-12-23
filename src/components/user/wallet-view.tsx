"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, Coins, Download, FileClock, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { CoinCounter } from "@/components/shared/coin-counter";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatCoins, formatDateTime, toLocalDateKey } from "@/lib/utils";

export interface WalletLedgerRow {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  amount: number;
  type: "task_reward" | "admin_credit" | "admin_deduct";
  note: string;
  createdAt: string;
}

type QuickFilter = "all" | "week" | "month" | "custom";

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function typeLabel(type: WalletLedgerRow["type"]): string {
  switch (type) {
    case "task_reward":
      return "Task reward";
    case "admin_credit":
      return "Admin credit";
    case "admin_deduct":
      return "Admin deduction";
  }
}

export function WalletView({
  balance,
  coinsInReview,
  transactions,
}: {
  balance: number;
  coinsInReview: number;
  transactions: WalletLedgerRow[];
}) {
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const earnedThisMonth = useMemo(() => {
    const now = new Date();
    const startMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return transactions
      .filter((t) => t.amount > 0 && new Date(t.createdAt).getTime() >= startMs)
      .reduce((sum, t) => sum + t.amount, 0);
  }, [transactions]);

  const filtered = useMemo(() => {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(now.getDate() - 6);
    const weekStartMs = weekStart.getTime();
    const monthStartMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return transactions.filter((txn) => {
      const txnMs = new Date(txn.createdAt).getTime();
      if (quickFilter === "week") return txnMs >= weekStartMs;
      if (quickFilter === "month") return txnMs >= monthStartMs;
      const day = toLocalDateKey(txn.createdAt);
      if (fromDate && day < fromDate) return false;
      if (toDate && day > toDate) return false;
      return true;
    });
  }, [transactions, quickFilter, fromDate, toDate]);

  const handleClear = () => {
    setQuickFilter("all");
    setFromDate("");
    setToDate("");
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.error("No transactions to export.");
      return;
    }
    const headers = ["Date", "Task / Note", "Type", "Amount"];
    const rows = filtered.map((t) => [
      formatDateTime(t.createdAt),
      t.taskTitle || t.note,
      typeLabel(t.type),
      t.amount,
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vivid-wallet-${toLocalDateKey(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} transactions`);
  };

  const hasFilters = quickFilter !== "all" || fromDate !== "" || toDate !== "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wallet"
        description="Your live coin balance is always calculated from your verified transaction ledger."
        actions={
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportCsv}
            className="min-h-[44px]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      {/* 3 Stat Cards: Balance, Earned this month, Coins in review (no duplicate Total earned) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="flex flex-col justify-between gap-3 border-[#D49B06] bg-gradient-to-br from-[#FDE68A] via-[#FACC15] to-[#EAB308] p-5 text-[#231900] shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#3B2B00]">Available balance</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3B2B00]/12 px-2.5 py-1 text-[12px] font-bold text-[#231900]">
              <Coins className="h-3.5 w-3.5" aria-hidden="true" />
              Verified
            </span>
          </div>
          <CoinCounter value={balance} className="text-[#1F1600]" />
          <p className="text-[12px] font-medium text-[#3B2B00]/90">
            Credited after admin proof approval.
          </p>
        </Card>

        <StatCard
          label="Earned this month"
          value={earnedThisMonth}
          helperText="Verified coins credited this month"
          tone="success"
          icon={<TrendingUp className="h-4 w-4" />}
        />

        <StatCard
          label="Coins in review"
          value={coinsInReview}
          helperText="Not yet credited until approved"
          tone={coinsInReview > 0 ? "accent" : "default"}
          href="/my-tasks?tab=in_review"
          icon={<FileClock className="h-4 w-4" />}
        />
      </div>

      {/* Filters Card */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick date filters">
            {(
              [
                { key: "week", label: "This week" },
                { key: "month", label: "This month" },
                { key: "all", label: "All" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setQuickFilter(item.key);
                  setFromDate("");
                  setToDate("");
                }}
                aria-pressed={quickFilter === item.key}
                className={cn(
                  "min-h-[38px] rounded-[8px] px-3.5 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                  quickFilter === item.key
                    ? "bg-aegean text-white font-semibold"
                    : "bg-background text-muted-text hover:bg-linen-subtle hover:text-ink"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {hasFilters && (
            <Button type="button" variant="secondary" size="sm" onClick={handleClear}>
              Clear
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-border-subtle pt-3 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <Label htmlFor="wallet-from" className="inline-flex items-center gap-1.5 text-[13px]">
              <Calendar className="h-3.5 w-3.5 text-muted-text" aria-hidden="true" />
              From date
            </Label>
            <Input
              id="wallet-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setQuickFilter("custom");
              }}
              className="h-10"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wallet-to" className="text-[13px]">
              To date
            </Label>
            <Input
              id="wallet-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setQuickFilter("custom");
              }}
              className="h-10"
            />
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="Complete tasks and get them approved to see coin transactions here."
          icon={<Coins className="h-8 w-8" />}
          action={
            hasFilters ? (
              <Button type="button" variant="secondary" onClick={handleClear}>
                Clear filters
              </Button>
            ) : (
              <Button asChild variant="primary">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            )
          }
        />
      ) : (
        <Card className="overflow-hidden p-0">
          {/* Desktop / Tablet Table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-[14px]">
              <thead className="border-b border-border-subtle bg-background text-[13px] font-medium text-muted-text">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Task / Note</th>
                  <th className="px-5 py-3 font-medium">Type</th>
                  <th className="px-5 py-3 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((txn) => (
                  <tr
                    key={txn.id}
                    className={cn(txn.taskId && "hover:bg-background/80")}
                  >
                    <td className="px-5 py-3.5 text-muted-text whitespace-nowrap">
                      {formatDateTime(txn.createdAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      {txn.taskId ? (
                        <Link
                          href={`/tasks/${txn.taskId}`}
                          className="font-medium text-ink hover:text-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                        >
                          {txn.taskTitle || txn.note}
                        </Link>
                      ) : (
                        <p className="font-medium text-ink">{txn.note}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={txn.amount >= 0 ? "success" : "error"}>
                        {typeLabel(txn.type)}
                      </Badge>
                    </td>
                    <td
                      className={cn(
                        "px-5 py-3.5 text-right font-semibold tabular-nums whitespace-nowrap",
                        txn.amount >= 0 ? "text-success" : "text-error-text"
                      )}
                    >
                      {txn.amount >= 0 ? "+" : ""}
                      {formatCoins(txn.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-border-subtle sm:hidden">
            {filtered.map((txn) => {
              const inner = (
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-[14px] font-medium text-ink">
                      {txn.taskTitle || txn.note}
                    </p>
                    <p className="text-[12px] text-muted-text">
                      {formatDateTime(txn.createdAt)}
                    </p>
                    <Badge variant={txn.amount >= 0 ? "success" : "error"} className="text-[11px]">
                      {typeLabel(txn.type)}
                    </Badge>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-[15px] font-bold tabular-nums",
                      txn.amount >= 0 ? "text-success" : "text-error-text"
                    )}
                  >
                    {txn.amount >= 0 ? "+" : ""}
                    {formatCoins(txn.amount)}
                  </span>
                </div>
              );
              return txn.taskId ? (
                <Link key={txn.id} href={`/tasks/${txn.taskId}`} className="block">
                  {inner}
                </Link>
              ) : (
                <div key={txn.id}>{inner}</div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
