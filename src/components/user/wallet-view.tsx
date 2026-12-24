"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Download,
  FileClock,
  Lock,
  RefreshCw,
  TrendingUp,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { updateUpiIdAction } from "@/app/actions/auth";
import { requestWithdrawalAction } from "@/app/actions/withdrawals";
import { CoinCounter } from "@/components/shared/coin-counter";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn, formatCoins, formatDate, formatDateTime, toLocalDateKey } from "@/lib/utils";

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

type HistoryTab = "withdrawals" | "ledger";
type DateFilter = "all" | "week" | "month";
type WithdrawalStatusFilter = "all" | "pending" | "paid" | "rejected";

const PAGE_SIZE = 10;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,250}@[a-zA-Z0-9]{2,64}$/;

function maskUpi(upi: string): string {
  const parts = upi.split("@");
  if (parts.length !== 2) return upi;
  const [local, handle] = parts;
  if (local.length <= 2) return `••@${handle}`;
  if (local.length <= 4) return `${local.slice(0, 1)}••${local.slice(-1)}@${handle}`;
  return `${local.slice(0, 2)}••••${local.slice(-2)}@${handle}`;
}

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

function WithdrawalStatusBadge({ status }: { status: WithdrawalRow["status"] }) {
  switch (status) {
    case "paid":
      return (
        <Badge variant="success">
          <CheckCircle2 aria-hidden="true" />
          Paid
        </Badge>
      );
    case "accepted":
      return (
        <Badge className="border border-blue-200 bg-blue-50 font-semibold text-blue-700">
          <Clock aria-hidden="true" />
          Pending payout
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="error">
          <XCircle aria-hidden="true" />
          Rejected
        </Badge>
      );
    default:
      return (
        <Badge variant="primary">
          <Clock aria-hidden="true" />
          Pending
        </Badge>
      );
  }
}

export function WalletView({
  balance,
  coinsInReview,
  earnedThisMonth,
  userUpiId,
  withdrawals,
  transactions,
  initialError = null,
}: {
  balance: number;
  coinsInReview: number;
  earnedThisMonth: number;
  userUpiId: string | null;
  withdrawals: WithdrawalRow[];
  transactions: WalletLedgerRow[];
  initialError?: string | null;
}) {
  const router = useRouter();

  // Tabs & filters
  const [historyTab, setHistoryTab] = useState<HistoryTab>("withdrawals");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [wdStatusFilter, setWdStatusFilter] = useState<WithdrawalStatusFilter>("all");
  const [visibleWithdrawals, setVisibleWithdrawals] = useState(PAGE_SIZE);
  const [visibleLedger, setVisibleLedger] = useState(PAGE_SIZE);
  const [expandedWdId, setExpandedWdId] = useState<string | null>(null);

  // UPI card state
  const [savedUpi, setSavedUpi] = useState(userUpiId || "");
  const [upiDraft, setUpiDraft] = useState(userUpiId || "");
  const [editingUpi, setEditingUpi] = useState(false);
  const [confirmingUpi, setConfirmingUpi] = useState(false);
  const [upiError, setUpiError] = useState<string | null>(null);
  const [savingUpi, setSavingUpi] = useState(false);

  // Withdrawal request dialog state (2-step: form -> confirm -> success)
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawStep, setWithdrawStep] = useState<"form" | "confirm" | "success">("form");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawUpi, setWithdrawUpi] = useState(userUpiId || "");
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [submittedAmount, setSubmittedAmount] = useState(0);

  const pendingWithdrawals = useMemo(
    () => withdrawals.filter((w) => w.status === "pending" || w.status === "accepted"),
    [withdrawals]
  );
  const pendingWithdrawTotal = useMemo(
    () => pendingWithdrawals.reduce((sum, w) => sum + w.amount, 0),
    [pendingWithdrawals]
  );
  const hasPendingWithdrawal = pendingWithdrawals.length > 0;
  const totalPaid = useMemo(
    () => withdrawals.filter((w) => w.status === "paid").reduce((sum, w) => sum + w.amount, 0),
    [withdrawals]
  );
  const withdrawableBalance = Math.max(0, balance);

  // Running balance for coin history (computed chronologically oldest -> newest, then returned newest -> oldest)
  const ledgerWithRunning = useMemo(() => {
    const asc = [...transactions].reverse();
    const withBal = asc.reduce<Array<WalletLedgerRow & { runningBalance: number }>>((acc, t) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].runningBalance : 0;
      acc.push({ ...t, runningBalance: prev + t.amount });
      return acc;
    }, []);
    return withBal.reverse();
  }, [transactions]);

  const dateStartMs = (filter: DateFilter) => {
    if (filter === "all") return 0;
    const now = new Date();
    if (filter === "week") {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(now.getDate() - 6);
      return d.getTime();
    }
    return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  };

  const filteredWithdrawals = useMemo(() => {
    const start = dateStartMs(dateFilter);
    return withdrawals.filter((w) => {
      if (start && new Date(w.createdAt).getTime() < start) return false;
      if (wdStatusFilter === "pending") return w.status === "pending" || w.status === "accepted";
      if (wdStatusFilter === "paid") return w.status === "paid";
      if (wdStatusFilter === "rejected") return w.status === "rejected";
      return true;
    });
  }, [withdrawals, dateFilter, wdStatusFilter]);

  const filteredLedger = useMemo(() => {
    const start = dateStartMs(dateFilter);
    return ledgerWithRunning.filter((t) => {
      if (start && new Date(t.createdAt).getTime() < start) return false;
      return true;
    });
  }, [ledgerWithRunning, dateFilter]);

  // UPI save handlers (validate -> confirm -> save)
  const handleUpiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = upiDraft.trim();
    if (!UPI_REGEX.test(clean)) {
      setUpiError("Enter a valid UPI ID (e.g. name@okicici or 9876543210@ybl).");
      return;
    }
    setUpiError(null);
    setConfirmingUpi(true);
  };

  const handleConfirmSaveUpi = async () => {
    const clean = upiDraft.trim();
    setSavingUpi(true);
    const res = await updateUpiIdAction(clean);
    setSavingUpi(false);
    if (!res.success) {
      toast.error(res.error || "Could not save UPI ID.");
      setConfirmingUpi(false);
      return;
    }
    setSavedUpi(clean);
    setWithdrawUpi(clean);
    setEditingUpi(false);
    setConfirmingUpi(false);
    toast.success("UPI ID saved for withdrawals");
    router.refresh();
  };

  // Withdrawal handlers (form -> confirm -> submit -> success)
  const openWithdrawModal = () => {
    setWithdrawUpi(savedUpi || "");
    setWithdrawAmount(withdrawableBalance > 0 ? String(withdrawableBalance) : "");
    setWithdrawError(null);
    setWithdrawStep("form");
    setWithdrawOpen(true);
  };

  const parsedAmount = Math.floor(Number(withdrawAmount));
  const remainingAfter = Number.isFinite(parsedAmount)
    ? Math.max(0, withdrawableBalance - parsedAmount)
    : withdrawableBalance;

  const handleWithdrawNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setWithdrawError("Enter a valid coin amount greater than 0.");
      return;
    }
    if (parsedAmount > withdrawableBalance) {
      setWithdrawError(`Insufficient balance. You can withdraw up to ${formatCoins(withdrawableBalance)} coins.`);
      return;
    }
    if (!UPI_REGEX.test(withdrawUpi.trim())) {
      setWithdrawError("Enter a valid UPI ID (e.g. name@okicici).");
      return;
    }
    setWithdrawError(null);
    setWithdrawStep("confirm");
  };

  const handleConfirmWithdraw = async () => {
    if (requesting) return;
    setRequesting(true);
    const res = await requestWithdrawalAction({
      amount: parsedAmount,
      upiId: withdrawUpi.trim(),
    });
    setRequesting(false);

    if (!res.success) {
      setWithdrawError(res.error || "Could not submit withdrawal request.");
      setWithdrawStep("form");
      toast.error(res.error || "Could not submit withdrawal request.");
      return;
    }

    setSubmittedAmount(parsedAmount);
    setWithdrawStep("success");
    toast.success("Withdrawal request submitted");
    router.refresh();
  };

  const handleExportCsv = () => {
    if (historyTab === "withdrawals") {
      if (filteredWithdrawals.length === 0) {
        toast.error("No withdrawals to export.");
        return;
      }
      const headers = ["Date", "Amount (coins)", "UPI ID", "Status", "Note"];
      const rows = filteredWithdrawals.map((w) => [
        formatDateTime(w.createdAt),
        w.amount,
        maskUpi(w.upiId),
        w.status === "accepted" ? "Pending payout" : w.status,
        w.adminNote || "",
      ]);
      const csv = [headers, ...rows].map((line) => line.map(escapeCsvCell).join(",")).join("\n");
      downloadCsv(csv, `vivid-withdrawals-${toLocalDateKey(new Date())}.csv`);
      toast.success(`Exported ${filteredWithdrawals.length} withdrawals`);
      return;
    }

    if (filteredLedger.length === 0) {
      toast.error("No coin history rows to export.");
      return;
    }
    const headers = ["Date", "Source / Note", "Type", "Amount", "Running balance"];
    const rows = filteredLedger.map((t) => [
      formatDateTime(t.createdAt),
      t.taskTitle || t.note,
      typeLabel(t.type),
      t.amount,
      t.runningBalance,
    ]);
    const csv = [headers, ...rows].map((line) => line.map(escapeCsvCell).join(",")).join("\n");
    downloadCsv(csv, `vivid-coin-history-${toLocalDateKey(new Date())}.csv`);
    toast.success(`Exported ${filteredLedger.length} transactions`);
  };

  if (initialError) {
    return (
      <div className="mx-auto max-w-[1216px] space-y-6">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Wallet
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Understand what you can withdraw, what is pending and where each coin came from.
          </p>
        </div>
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-8 w-8 text-error-text" aria-hidden="true" />
          <p className="text-[15px] font-semibold text-ink">Could not load wallet</p>
          <p className="max-w-md text-[13px] text-muted-text">{initialError}</p>
          <Button
            type="button"
            variant="secondary"
            className="mt-1 min-h-[44px]"
            onClick={() => router.refresh()}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const disabledReason =
    withdrawableBalance <= 0 ? "No coins available to withdraw yet." : null;

  return (
    <div className="mx-auto max-w-[1216px] space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Wallet
        </h1>
        <p className="mt-1 text-[14px] text-muted-text">
          See how much you can withdraw, what is pending, and where each coin came from.
        </p>
      </div>

      {/* 1. Balance panel (left) + 2x2 summary figures (right) */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <Card className="flex flex-col justify-between gap-4 border-[#D49B06] bg-gradient-to-br from-[#FDE68A] via-[#FACC15] to-[#EAB308] p-5 text-[#231900] shadow-sm sm:p-6 lg:col-span-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#3B2B00]">Available balance</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#3B2B00]/12 px-2.5 py-0.5 text-[11px] font-bold text-[#231900]">
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                Verified coins
              </span>
            </div>
            <CoinCounter value={withdrawableBalance} className="text-[#1F1600]" />
            <p className="text-[12px] font-medium text-[#3B2B00]/90">
              {disabledReason ?? "Ready to request payout to your UPI ID."}
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            disabled={withdrawableBalance <= 0}
            onClick={openWithdrawModal}
            className="min-h-[44px] w-full bg-[#231900] font-semibold text-white hover:bg-[#3B2B00] disabled:bg-[#231900]/45"
          >
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            Request withdrawal
          </Button>
        </Card>

        <div className="grid grid-cols-2 gap-3 lg:col-span-7 lg:gap-4">
          <Card className="flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between text-muted-text">
              <span className="text-[12px] font-medium">Earned this month</span>
              <TrendingUp className="h-4 w-4 text-success-text" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[22px] font-bold tabular-nums text-success-text sm:text-[26px]">
              +{formatCoins(earnedThisMonth)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-text">Verified credits</p>
          </Card>

          <Link
            href="/my-tasks?tab=in_review"
            className="group flex flex-col justify-between rounded-[12px] border border-border-subtle bg-surface p-4 transition-colors duration-150 hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean sm:p-5"
          >
            <div className="flex items-center justify-between text-muted-text">
              <span className="text-[12px] font-medium group-hover:text-aegean">In review</span>
              <FileClock className="h-4 w-4 text-warning-text" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[22px] font-bold tabular-nums text-ink sm:text-[26px]">
              {formatCoins(coinsInReview)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-aegean">View tasks →</p>
          </Link>

          <Card className="flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between text-muted-text">
              <span className="text-[12px] font-medium">Pending withdrawal</span>
              <Clock className="h-4 w-4 text-aegean" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[22px] font-bold tabular-nums text-ink sm:text-[26px]">
              {formatCoins(pendingWithdrawTotal)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-text">
              {pendingWithdrawals.length === 1
                ? "1 open request"
                : `${pendingWithdrawals.length} open requests`}
            </p>
          </Card>

          <Card className="flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-center justify-between text-muted-text">
              <span className="text-[12px] font-medium">Total paid</span>
              <CheckCircle2 className="h-4 w-4 text-success-text" aria-hidden="true" />
            </div>
            <p className="mt-2 text-[22px] font-bold tabular-nums text-ink sm:text-[26px]">
              {formatCoins(totalPaid)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-text">Completed payouts</p>
          </Card>
        </div>
      </div>

      {/* 2. Compact Payout UPI ID card */}
      <Card
        className={cn(
          "p-4 sm:p-5",
          savedUpi ? "border-border-subtle bg-surface" : "border-attention-text/30 bg-attention-bg"
        )}
      >
        {!editingUpi && savedUpi ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-success-tint text-success-text">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-muted-text">Payout UPI ID</p>
                <p className="truncate text-[15px] font-bold text-ink">{maskUpi(savedUpi)}</p>
              </div>
            </div>

            {hasPendingWithdrawal ? (
              <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-border-subtle bg-background px-3 py-1.5 text-[12px] font-medium text-muted-text">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Locked while withdrawal is pending
              </span>
            ) : (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="min-h-[44px] self-start sm:min-h-[38px] sm:self-auto"
                onClick={() => {
                  setUpiDraft(savedUpi);
                  setUpiError(null);
                  setConfirmingUpi(false);
                  setEditingUpi(true);
                }}
              >
                Edit
              </Button>
            )}
          </div>
        ) : (
          <form onSubmit={handleUpiSubmit} className="space-y-3">
            <div className="flex flex-col gap-1">
              <Label htmlFor="wallet-upi-input" className="text-[14px] font-semibold text-ink">
                {savedUpi ? "Update your payout UPI ID" : "Add your UPI ID to receive payouts"}
              </Label>
              <p className="text-[12px] text-muted-text">
                Double-check your UPI ID carefully before confirming.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="wallet-upi-input"
                type="text"
                value={upiDraft}
                onChange={(e) => {
                  setUpiDraft(e.target.value);
                  setUpiError(null);
                }}
                placeholder="e.g. name@okicici or 9876543210@ybl"
                disabled={savingUpi || hasPendingWithdrawal}
                className="h-11 bg-surface sm:max-w-[360px]"
              />
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={savingUpi || hasPendingWithdrawal}
                  className="min-h-[44px] flex-1 sm:flex-none"
                >
                  Save UPI ID
                </Button>
                {savedUpi && (
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-[44px]"
                    onClick={() => {
                      setEditingUpi(false);
                      setConfirmingUpi(false);
                      setUpiError(null);
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
            {upiError && <p className="text-[12px] font-medium text-error-text">{upiError}</p>}
          </form>
        )}
      </Card>

      {/* 3. History section: Tabs + filters + Export CSV */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div
            role="tablist"
            aria-label="Wallet history tabs"
            className="inline-flex w-full rounded-[10px] border border-border-subtle bg-surface p-1 md:w-auto"
          >
            {(
              [
                { key: "withdrawals", label: "Withdrawals", count: withdrawals.length },
                { key: "ledger", label: "Coin history", count: transactions.length },
              ] as const
            ).map((t) => {
              const active = historyTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setHistoryTab(t.key)}
                  className={cn(
                    "inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean md:min-h-[36px] md:flex-none",
                    active ? "bg-aegean font-semibold text-white" : "text-muted-text hover:text-ink"
                  )}
                >
                  <span>{t.label}</span>
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-background text-muted-text"
                    )}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {historyTab === "withdrawals" && (
              <select
                value={wdStatusFilter}
                onChange={(e) => {
                  setWdStatusFilter(e.target.value as WithdrawalStatusFilter);
                  setVisibleWithdrawals(PAGE_SIZE);
                }}
                aria-label="Filter withdrawals by status"
                className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none focus:ring-2 focus:ring-aegean/20 sm:h-10"
              >
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="rejected">Rejected</option>
              </select>
            )}

            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as DateFilter);
                setVisibleWithdrawals(PAGE_SIZE);
                setVisibleLedger(PAGE_SIZE);
              }}
              aria-label="Filter by date"
              className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none focus:ring-2 focus:ring-aegean/20 sm:h-10"
            >
              <option value="all">All time</option>
              <option value="week">This week</option>
              <option value="month">This month</option>
            </select>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExportCsv}
              className="min-h-[44px] sm:min-h-[40px]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Withdrawals tab */}
        {historyTab === "withdrawals" ? (
          filteredWithdrawals.length === 0 ? (
            <EmptyState
              title="No withdrawal requests yet"
              description="Earn coins from completed tasks and request a payout to your UPI ID."
              icon={<Wallet className="h-8 w-8" />}
              action={
                <Button asChild variant="primary" className="min-h-[44px]">
                  <Link href="/tasks">Browse tasks</Link>
                </Button>
              }
            />
          ) : (
            <>
              <Card className="divide-y divide-border-subtle overflow-hidden p-0">
                {filteredWithdrawals.slice(0, visibleWithdrawals).map((w) => {
                  const expanded = expandedWdId === w.id;
                  return (
                    <div key={w.id}>
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() => setExpandedWdId(expanded ? null : w.id)}
                        className="flex w-full min-h-[68px] items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-background/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aegean sm:px-5"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[15px] font-bold tabular-nums text-ink">
                              {formatCoins(w.amount)} coins
                            </span>
                            <WithdrawalStatusBadge status={w.status} />
                          </div>
                          <p className="text-[12px] text-muted-text">
                            {formatDateTime(w.createdAt)}
                            {w.status === "rejected" ? " · Coins returned to your wallet" : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-muted-text" aria-hidden="true">
                          {expanded ? (
                            <ChevronUp className="h-4 w-4" />
                          ) : (
                            <ChevronDown className="h-4 w-4" />
                          )}
                        </span>
                      </button>

                      {expanded && (
                        <div className="space-y-3 border-t border-border-subtle bg-background/50 px-4 py-3.5 text-[13px] sm:px-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-muted-text">UPI ID</span>
                            <span className="font-semibold text-ink">{maskUpi(w.upiId)}</span>
                          </div>

                          {/* Timeline: Requested -> Reviewed -> Paid */}
                          <ol className="grid grid-cols-3 gap-2 pt-1">
                            {[
                              { label: "Requested", done: true, date: w.createdAt },
                              {
                                label: "Reviewed",
                                done: w.status !== "pending",
                                date: w.reviewedAt,
                              },
                              {
                                label: w.status === "rejected" ? "Refunded" : "Paid",
                                done: w.status === "paid" || w.status === "rejected",
                                date:
                                  w.status === "paid" || w.status === "rejected"
                                    ? w.reviewedAt
                                    : null,
                              },
                            ].map((step) => (
                              <li key={step.label} className="space-y-0.5">
                                <p
                                  className={cn(
                                    "text-[11px] font-semibold",
                                    step.done
                                      ? w.status === "rejected" && step.label === "Refunded"
                                        ? "text-error-text"
                                        : "text-success-text"
                                      : "text-muted-text"
                                  )}
                                >
                                  {step.done ? "✓ " : "○ "}
                                  {step.label}
                                </p>
                                {step.date && (
                                  <p className="text-[10px] text-muted-text">
                                    {formatDate(step.date)}
                                  </p>
                                )}
                              </li>
                            ))}
                          </ol>

                          {w.adminNote && (
                            <p
                              className={cn(
                                "rounded-[8px] px-3 py-2 text-[12px]",
                                w.status === "rejected"
                                  ? "border border-error-text/20 bg-error-tint text-error-text"
                                  : "border border-border-subtle bg-surface text-ink"
                              )}
                            >
                              <span className="font-semibold">
                                {w.status === "rejected" ? "Reason: " : "Note: "}
                              </span>
                              {w.adminNote}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </Card>

              {filteredWithdrawals.length > visibleWithdrawals && (
                <div className="flex justify-center pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-[44px]"
                    onClick={() => setVisibleWithdrawals((c) => c + PAGE_SIZE)}
                  >
                    Load more ({filteredWithdrawals.length - visibleWithdrawals} remaining)
                  </Button>
                </div>
              )}
            </>
          )
        ) : filteredLedger.length === 0 ? (
          <EmptyState
            title="No coin activity yet"
            description="Complete a task to earn your first coins."
            icon={<Coins className="h-8 w-8" />}
            action={
              <Button asChild variant="primary" className="min-h-[44px]">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            }
          />
        ) : (
          <>
            <Card className="divide-y divide-border-subtle overflow-hidden p-0">
              {filteredLedger.slice(0, visibleLedger).map((txn) => (
                <div
                  key={txn.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0 space-y-0.5">
                    {txn.taskId ? (
                      <Link
                        href={`/tasks/${txn.taskId}`}
                        className="block truncate text-[14px] font-semibold text-ink hover:text-aegean"
                      >
                        {txn.taskTitle || txn.note}
                      </Link>
                    ) : (
                      <p className="truncate text-[14px] font-semibold text-ink">
                        {txn.taskTitle || txn.note}
                      </p>
                    )}
                    <p className="text-[12px] text-muted-text">
                      {typeLabel(txn.type)} · {formatDateTime(txn.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span
                      className={cn(
                        "text-[14px] font-bold tabular-nums",
                        txn.amount >= 0 ? "text-success-text" : "text-error-text"
                      )}
                    >
                      {txn.amount >= 0 ? `+${formatCoins(txn.amount)}` : formatCoins(txn.amount)}
                    </span>
                    <span className="min-w-[92px] text-right text-[12px] tabular-nums text-muted-text">
                      Bal: {formatCoins(txn.runningBalance)}
                    </span>
                  </div>
                </div>
              ))}
            </Card>

            {filteredLedger.length > visibleLedger && (
              <div className="flex justify-center pt-1">
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-[44px]"
                  onClick={() => setVisibleLedger((c) => c + PAGE_SIZE)}
                >
                  Load more ({filteredLedger.length - visibleLedger} remaining)
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Confirm UPI ID dialog */}
      <DialogPrimitive.Root open={confirmingUpi} onOpenChange={setConfirmingUpi}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-[400px] -translate-x-1/2 -translate-y-1/2 rounded-[16px] border border-border-subtle bg-surface p-5 shadow-xl focus:outline-none">
            <DialogPrimitive.Title className="text-[18px] font-bold text-ink">
              Confirm UPI ID
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-1.5 text-[13px] text-muted-text">
              Please verify your UPI ID is correct before saving:
            </DialogPrimitive.Description>
            <p className="mt-3 rounded-[10px] border border-border-subtle bg-background px-3.5 py-2.5 text-center text-[15px] font-bold text-ink">
              {upiDraft.trim()}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                className="min-h-[44px]"
                onClick={() => setConfirmingUpi(false)}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="primary"
                isLoading={savingUpi}
                className="min-h-[44px]"
                onClick={() => void handleConfirmSaveUpi()}
              >
                Confirm &amp; save
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Withdrawal Request Modal (desktop) / Bottom sheet (mobile) */}
      <DialogPrimitive.Root
        open={withdrawOpen}
        onOpenChange={(open) => {
          if (!requesting) setWithdrawOpen(open);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content
            className={cn(
              "fixed z-50 flex flex-col bg-surface p-5 shadow-xl focus:outline-none",
              "inset-x-0 bottom-0 rounded-t-[20px] border-t border-border-subtle",
              "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-[440px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[16px] sm:border"
            )}
          >
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <DialogPrimitive.Title className="text-[18px] font-bold text-ink">
                  {withdrawStep === "form"
                    ? "Request withdrawal"
                    : withdrawStep === "confirm"
                      ? "Confirm withdrawal"
                      : "Request submitted"}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-[13px] text-muted-text">
                  {withdrawStep === "form"
                    ? `Available balance: ${formatCoins(withdrawableBalance)} coins`
                    : withdrawStep === "confirm"
                      ? "Please review the details before submitting."
                      : "Your coins have been reserved for payout."}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close"
                disabled={requesting}
                className="flex h-9 w-9 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            {withdrawStep === "form" && (
              <form onSubmit={handleWithdrawNext} className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="wd-amount">Coins to withdraw</Label>
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(String(withdrawableBalance))}
                      className="text-[12px] font-semibold text-aegean hover:underline"
                    >
                      Withdraw all
                    </button>
                  </div>
                  <Input
                    id="wd-amount"
                    type="number"
                    min={1}
                    max={withdrawableBalance}
                    step={1}
                    value={withdrawAmount}
                    onChange={(e) => {
                      setWithdrawAmount(e.target.value);
                      setWithdrawError(null);
                    }}
                    className="h-11"
                  />
                  <p className="text-[12px] text-muted-text">
                    Remaining balance:{" "}
                    <strong className="text-ink">{formatCoins(remainingAfter)} coins</strong>
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wd-upi">UPI ID</Label>
                  <Input
                    id="wd-upi"
                    type="text"
                    value={withdrawUpi}
                    onChange={(e) => {
                      setWithdrawUpi(e.target.value);
                      setWithdrawError(null);
                    }}
                    placeholder="e.g. name@okicici"
                    className="h-11"
                  />
                </div>

                {withdrawError && (
                  <p className="rounded-[8px] border border-error-text/20 bg-error-tint px-3 py-2 text-[12px] font-medium text-error-text">
                    {withdrawError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-[44px]"
                    onClick={() => setWithdrawOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="cta" className="min-h-[44px]">
                    Continue
                  </Button>
                </div>
              </form>
            )}

            {withdrawStep === "confirm" && (
              <div className="space-y-4">
                <div className="space-y-2 rounded-[12px] border border-border-subtle bg-background p-4 text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-muted-text">Amount</span>
                    <span className="font-bold text-ink">{formatCoins(parsedAmount)} coins</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-text">UPI ID</span>
                    <span className="font-semibold text-ink">{withdrawUpi.trim()}</span>
                  </div>
                  <div className="flex justify-between border-t border-border-subtle pt-2">
                    <span className="text-muted-text">Remaining balance</span>
                    <span className="font-bold text-ink">{formatCoins(remainingAfter)} coins</span>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={requesting}
                    className="min-h-[44px]"
                    onClick={() => setWithdrawStep("form")}
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    variant="cta"
                    isLoading={requesting}
                    disabled={requesting}
                    className="min-h-[44px]"
                    onClick={() => void handleConfirmWithdraw()}
                  >
                    Confirm &amp; submit
                  </Button>
                </div>
              </div>
            )}

            {withdrawStep === "success" && (
              <div className="space-y-4 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-tint text-success-text">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="text-[14px] text-ink">
                  Your withdrawal request for{" "}
                  <strong>{formatCoins(submittedAmount)} coins</strong> has been submitted for admin
                  review and payout.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  className="min-h-[44px] w-full"
                  onClick={() => setWithdrawOpen(false)}
                >
                  Done
                </Button>
              </div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
