"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  FileClock,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { updateUpiIdAction } from "@/app/actions/auth";
import { requestWithdrawalAction } from "@/app/actions/withdrawals";
import { CoinCounter } from "@/components/shared/coin-counter";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatCoins, formatDateTime, toLocalDateKey } from "@/lib/utils";

export interface WalletLedgerRow {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  amount: number;
  type: "task_reward" | "admin_credit" | "admin_deduct" | "withdrawal" | "withdrawal_refund";
  note: string;
  createdAt: string;
}

export interface WithdrawalRow {
  id: string;
  amount: number;
  upiId: string;
  status: "pending" | "accepted" | "paid" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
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
    case "withdrawal":
      return "Withdrawal";
    case "withdrawal_refund":
      return "Withdrawal refund";
  }
}

export function WalletView({
  balance,
  coinsInReview,
  userUpiId,
  withdrawals,
  transactions,
}: {
  balance: number;
  coinsInReview: number;
  userUpiId: string | null;
  withdrawals: WithdrawalRow[];
  transactions: WalletLedgerRow[];
}) {
  const router = useRouter();
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Withdrawal request modal state
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawUpi, setWithdrawUpi] = useState(userUpiId || "");
  const [requesting, setRequesting] = useState(false);

  // Inline UPI ID state on Wallet page
  const [savedUpi, setSavedUpi] = useState(userUpiId || "");
  const [upiDraft, setUpiDraft] = useState(userUpiId || "");
  const [editingUpi, setEditingUpi] = useState(!userUpiId);
  const [savingUpi, setSavingUpi] = useState(false);

  const handleSaveWalletUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = upiDraft.trim();
    if (!clean) {
      toast.error("Please enter your UPI ID.");
      return;
    }
    setSavingUpi(true);
    const res = await updateUpiIdAction(clean);
    setSavingUpi(false);
    if (!res.success) {
      toast.error(res.error || "Could not save UPI ID.");
      return;
    }
    setSavedUpi(clean);
    setWithdrawUpi(clean);
    setEditingUpi(false);
    toast.success("UPI ID saved for rewards & withdrawals");
    router.refresh();
  };

  // Coins are deducted immediately upon requesting withdrawal, so available wallet balance is already exact
  const pendingWithdrawTotal = useMemo(
    () =>
      withdrawals
        .filter((w) => w.status === "pending" || w.status === "accepted")
        .reduce((sum, w) => sum + w.amount, 0),
    [withdrawals]
  );

  const withdrawableBalance = Math.max(0, balance);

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

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requesting) return;

    const amount = Math.floor(Number(withdrawAmount));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a valid coin amount greater than zero.");
      return;
    }
    if (amount > withdrawableBalance) {
      toast.error(`You can withdraw up to ${formatCoins(withdrawableBalance)} coins.`);
      return;
    }
    if (!/^[a-zA-Z0-9._-]{2,250}@[a-zA-Z0-9]{2,64}$/.test(withdrawUpi.trim())) {
      toast.error("Enter a valid UPI ID (e.g. name@okicici).");
      return;
    }

    setRequesting(true);
    const res = await requestWithdrawalAction({
      amount,
      upiId: withdrawUpi.trim(),
    });
    setRequesting(false);

    if (!res.success) {
      toast.error(res.error || "Could not submit withdrawal request.");
      return;
    }

    toast.success("Withdrawal request submitted for admin payout.");
    setWithdrawOpen(false);
    setWithdrawAmount("");
    router.refresh();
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
        description="Track your coins and request withdrawals directly to your UPI ID."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              onClick={handleExportCsv}
              className="min-h-[44px]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
            <Button
              type="button"
              variant="cta"
              disabled={withdrawableBalance <= 0}
              onClick={() => {
                setWithdrawUpi(savedUpi || "");
                setWithdrawAmount(withdrawableBalance > 0 ? String(withdrawableBalance) : "");
                setWithdrawOpen(true);
              }}
              className="min-h-[44px]"
            >
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              Request withdrawal
            </Button>
          </div>
        }
      />

      {/* 3 Stat Cards: Balance (Golden), Earned this month, Coins in review */}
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
            {pendingWithdrawTotal > 0
              ? `${formatCoins(withdrawableBalance)} withdrawable · ${formatCoins(pendingWithdrawTotal)} pending payout`
              : "Credited after admin proof approval."}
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

      {/* Payout UPI ID Card / Missing UPI Prompt */}
      <Card
        className={cn(
          "p-4 sm:p-5",
          savedUpi
            ? "border-success/25 bg-success-tint/50"
            : "border-attention-text/30 bg-attention-bg"
        )}
      >
        {!editingUpi && savedUpi ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-success text-white">
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-muted-text">Payout UPI ID</p>
                <p className="truncate text-[15px] font-bold text-ink">{savedUpi}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setUpiDraft(savedUpi);
                setEditingUpi(true);
              }}
              className="self-start sm:self-auto"
            >
              Edit UPI ID
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSaveWalletUpi} className="space-y-3">
            <div className="flex items-start gap-2.5">
              <span
                className={cn(
                  "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]",
                  savedUpi
                    ? "bg-success/15 text-success"
                    : "bg-attention-text/15 text-attention-text"
                )}
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[14px] font-semibold text-ink">
                  {savedUpi ? "Update your UPI ID" : "Add your UPI ID to get rewards"}
                </p>
                <p className="text-[13px] text-muted-text">
                  Enter your UPI ID so the admin can send your reward payouts smoothly.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Input
                value={upiDraft}
                onChange={(e) => setUpiDraft(e.target.value)}
                placeholder="e.g. name@okicici or 9876543210@ybl"
                aria-label="UPI ID"
                className="h-11 bg-surface sm:max-w-sm"
                required
              />
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="cta"
                  isLoading={savingUpi}
                  className="min-h-[44px]"
                >
                  Save UPI ID
                </Button>
                {savedUpi && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEditingUpi(false)}
                    className="min-h-[44px]"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </form>
        )}
      </Card>

      {/* Withdrawal Requests History */}
      {withdrawals.length > 0 && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-border-subtle px-5 py-3.5">
            <h2 className="text-[16px] font-bold text-ink">Withdrawal requests</h2>
            <p className="text-[13px] text-muted-text">
              Track payouts requested to your UPI ID.
            </p>
          </div>
          <div className="divide-y divide-border-subtle">
            {withdrawals.map((w) => (
              <div
                key={w.id}
                className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-bold text-ink tabular-nums">
                      {formatCoins(w.amount)} coins
                    </span>
                    {w.status === "paid" && (
                      <Badge variant="success">
                        <CheckCircle2 aria-hidden="true" />
                        Paid
                      </Badge>
                    )}
                    {w.status === "accepted" && (
                      <Badge className="border border-blue-200 bg-blue-50 font-semibold text-blue-700">
                        <Clock aria-hidden="true" />
                        Accepted
                      </Badge>
                    )}
                    {w.status === "pending" && (
                      <Badge variant="primary">
                        <Clock aria-hidden="true" />
                        Pending
                      </Badge>
                    )}
                    {w.status === "rejected" && (
                      <Badge variant="error">
                        <XCircle aria-hidden="true" />
                        Rejected
                      </Badge>
                    )}
                  </div>
                  <p className="text-[13px] text-muted-text">
                    UPI: <strong className="text-ink">{w.upiId}</strong> ·{" "}
                    {formatDateTime(w.createdAt)}
                  </p>
                  {w.status === "paid" && (
                    <p className="rounded-[8px] border border-success/25 bg-success-tint px-3 py-1.5 text-[13px] font-medium text-success">
                      The coins/money ({formatCoins(w.amount)} coins) have been credited to your
                      UPI ID <strong>{w.upiId}</strong>. Please check.
                    </p>
                  )}
                  {w.status === "accepted" && (
                    <p className="rounded-[8px] border border-blue-200 bg-blue-50 px-3 py-1.5 text-[13px] font-medium text-blue-700">
                      Your request was accepted and payout to <strong>{w.upiId}</strong> is in
                      progress.
                    </p>
                  )}
                  {w.status === "rejected" && (
                    <p className="rounded-[8px] border border-error-text/25 bg-error-tint px-3 py-1.5 text-[13px] font-medium text-error-text">
                      Request is rejected. <strong>{formatCoins(w.amount)} coins</strong> have been
                      credited back to your wallet.
                      {w.adminNote ? ` Reason: ${w.adminNote}` : ""}
                    </p>
                  )}
                  {w.adminNote && w.status !== "rejected" && (
                    <p className="text-[12px] text-muted-text">
                      Note: <span className="text-ink">{w.adminNote}</span>
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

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

      {/* Request Withdrawal Dialog */}
      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request withdrawal</DialogTitle>
            <DialogDescription>
              Withdrawable balance:{" "}
              <strong className="text-ink tabular-nums">
                {formatCoins(withdrawableBalance)} coins
              </strong>
              . Admin will send the payout to your UPI ID.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRequestWithdrawal} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="wd-amount">Coins to withdraw</Label>
              <Input
                id="wd-amount"
                type="number"
                min={1}
                max={withdrawableBalance}
                step={1}
                required
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                placeholder="Enter amount"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wd-upi">UPI ID</Label>
              <Input
                id="wd-upi"
                required
                value={withdrawUpi}
                onChange={(e) => setWithdrawUpi(e.target.value)}
                placeholder="e.g. name@okicici or 9876543210@ybl"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                disabled={requesting}
                onClick={() => setWithdrawOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="cta" isLoading={requesting}>
                Submit request
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
