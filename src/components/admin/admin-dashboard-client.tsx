"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  FileCheck,
  FileImage,
  Info,
  ListTodo,
  Plus,
  RefreshCw,
  Send,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { approveSubmissionAction, rejectSubmissionAction } from "@/app/actions/admin";
import {
  CompletionsChart,
  type ChartMetric,
  type DailyMetricPoint,
} from "@/components/admin/completions-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCoins, formatDate, formatDateTime, toLocalDateKey } from "@/lib/utils";

export type DateRangePreset = "7" | "30" | "90" | "custom";
type ActivityFilter = "all" | "proofs" | "users" | "withdrawals";

export interface DashboardUserRow {
  id: string;
  full_name: string;
  email: string;
  status: string;
  created_at: string;
}

export interface DashboardTaskRow {
  id: string;
  title: string;
  status: string;
  coin_reward: number;
  max_completions: number;
  ends_at?: string;
  created_at: string;
}

export interface DashboardSubmissionRow {
  id: string;
  task_id: string;
  user_id: string;
  status: string;
  proof_path?: string | null;
  proof_text?: string | null;
  reject_reason: string | null;
  started_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
}

export interface DashboardTxnRow {
  id: string;
  user_id: string;
  submission_id: string | null;
  amount: number;
  type: string;
  note?: string | null;
  created_at: string;
}

export interface DashboardWithdrawalRow {
  id: string;
  user_id: string;
  amount: number;
  upi_id: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface DashboardInitialErrors {
  users?: string | null;
  tasks?: string | null;
  submissions?: string | null;
  transactions?: string | null;
  withdrawals?: string | null;
}

interface ActivityEvent {
  id: string;
  category: "proofs" | "users" | "withdrawals";
  kind: "signup" | "submitted" | "approved" | "rejected" | "withdrawal";
  userName: string;
  taskTitle: string | null;
  timestamp: string;
  detail: string;
  href: string;
}

const PROOF_REJECT_PRESETS = [
  "Screenshot is unclear or cropped",
  "Required comment or action not visible",
  "Submitted wrong post or link",
  "Duplicate or previously used proof",
];

function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

function formatRelative(iso: string, nowMs: number): string {
  if (!nowMs) return formatDate(iso);
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function extractUrls(text: string | null | undefined): string[] {
  if (!text) return [];
  return Array.from(new Set(text.match(/https?:\/\/[^\s)>,]+/g) ?? []));
}

function getProofSrc(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("/")) return path;
  return `/api/proofs/${encodeURIComponent(path)}`;
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-error-text/25 bg-error-tint px-3.5 py-2.5 text-[13px] text-error-text"
    >
      <span className="inline-flex items-center gap-2">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        {message}
      </span>
      <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        Try again
      </Button>
    </div>
  );
}

export function AdminDashboardClient({
  initialUsers,
  initialTasks,
  initialSubmissions,
  initialTransactions,
  initialWithdrawals = [],
  serverNowMs = 0,
  initialErrors = {},
}: {
  initialUsers: DashboardUserRow[];
  initialTasks: DashboardTaskRow[];
  initialSubmissions: DashboardSubmissionRow[];
  initialTransactions: DashboardTxnRow[];
  initialWithdrawals?: DashboardWithdrawalRow[];
  serverNowMs?: number;
  initialErrors?: DashboardInitialErrors;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [nowMs, setNowMs] = useState(serverNowMs);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const [users, setUsers] = useState(initialUsers);
  const [tasks, setTasks] = useState(initialTasks);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [withdrawals, setWithdrawals] = useState(initialWithdrawals);
  const [errors, setErrors] = useState(initialErrors);

  // URL-synced date range
  const urlRange = searchParams.get("range");
  const rangePreset: DateRangePreset =
    urlRange === "7" || urlRange === "30" || urlRange === "90" || urlRange === "custom"
      ? urlRange
      : "30";
  const customFrom = searchParams.get("from") ?? "";
  const customTo = searchParams.get("to") ?? "";

  const [chartMetric, setChartMetric] = useState<ChartMetric>("completions");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [coinsInfoOpen, setCoinsInfoOpen] = useState(false);

  // Review Queue side drawer
  const [reviewSub, setReviewSub] = useState<DashboardSubmissionRow | null>(null);
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);

  const updateRangeUrl = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v || (k === "range" && v === "30")) next.delete(k);
      else next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Realtime updates
  const reloadAll = useCallback(async () => {
    const supabase = createClient();
    const [uRes, tRes, sRes, txRes, wRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, email, status, created_at")
        .eq("role", "user")
        .order("created_at", { ascending: false }),
      supabase
        .from("tasks")
        .select("id, title, status, coin_reward, max_completions, ends_at, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("task_submissions")
        .select(
          "id, task_id, user_id, status, proof_path, proof_text, reject_reason, started_at, submitted_at, reviewed_at"
        )
        .order("started_at", { ascending: false }),
      supabase
        .from("wallet_transactions")
        .select("id, user_id, submission_id, amount, type, note, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("withdrawal_requests")
        .select("id, user_id, amount, upi_id, status, admin_note, created_at, reviewed_at")
        .order("created_at", { ascending: false }),
    ]);

    if (!uRes.error) setUsers(uRes.data ?? []);
    if (!tRes.error) setTasks(tRes.data ?? []);
    if (!sRes.error) setSubmissions(sRes.data ?? []);
    if (!txRes.error) setTransactions(txRes.data ?? []);
    if (!wRes.error) setWithdrawals(wRes.data ?? []);
    setErrors({
      users: uRes.error?.message ?? null,
      tasks: tRes.error?.message ?? null,
      submissions: sRes.error?.message ?? null,
      transactions: txRes.error?.message ?? null,
      withdrawals: wRes.error?.message ?? null,
    });
  }, []);

  // Compute start/end window
  const { startMs, endMs, rangeDays, prevStartMs } = useMemo(() => {
    const end = nowMs ? new Date(nowMs) : new Date();
    end.setHours(23, 59, 59, 999);
    if (rangePreset === "custom" && customFrom && customTo) {
      const s = new Date(`${customFrom}T00:00:00`);
      const e = new Date(`${customTo}T23:59:59.999`);
      if (e.getTime() >= s.getTime()) {
        const days = Math.max(1, Math.min(180, Math.round((e.getTime() - s.getTime()) / 86_400_000)));
        return {
          startMs: s.getTime(),
          endMs: e.getTime(),
          rangeDays: days,
          prevStartMs: s.getTime() - days * 86_400_000,
        };
      }
    }
    const days = rangePreset === "7" ? 7 : rangePreset === "90" ? 90 : 30;
    const s = new Date(end);
    s.setHours(0, 0, 0, 0);
    s.setDate(s.getDate() - (days - 1));
    return {
      startMs: s.getTime(),
      endMs: end.getTime(),
      rangeDays: days,
      prevStartMs: s.getTime() - days * 86_400_000,
    };
  }, [rangePreset, customFrom, customTo, nowMs]);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  // Historical rewards from deleted tasks (type=task_reward, submission_id is null)
  const historicalRewardTxns = useMemo(
    () =>
      transactions.filter(
        (t) => t.type === "task_reward" && Number(t.amount) > 0 && !t.submission_id
      ),
    [transactions]
  );

  const activeApprovedSubs = useMemo(
    () => submissions.filter((s) => s.status === "completed"),
    [submissions]
  );

  const pendingProofs = useMemo(
    () =>
      submissions
        .filter((s) => s.status === "under_review")
        .sort(
          (a, b) =>
            new Date(a.submitted_at || a.started_at).getTime() -
            new Date(b.submitted_at || b.started_at).getTime()
        ),
    [submissions]
  );

  const pendingUsers = useMemo(
    () =>
      users
        .filter((u) => u.status === "pending")
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [users]
  );

  const openWithdrawals = useMemo(
    () =>
      withdrawals
        .filter((w) => w.status === "pending" || w.status === "accepted")
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [withdrawals]
  );

  const openWithdrawalCoins = useMemo(
    () => openWithdrawals.reduce((sum, w) => sum + Number(w.amount || 0), 0),
    [openWithdrawals]
  );

  // Task slot usage
  const takenSlotsByTask = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of submissions) {
      if (s.status === "in_progress" || s.status === "under_review" || s.status === "completed") {
        map.set(s.task_id, (map.get(s.task_id) || 0) + 1);
      }
    }
    return map;
  }, [submissions]);

  const publishedTasks = useMemo(() => tasks.filter((t) => t.status === "published"), [tasks]);
  const tasksEndingSoon = useMemo(() => {
    const weekOut = nowMs + 7 * 86_400_000;
    return publishedTasks.filter((t) => {
      if (!t.ends_at) return false;
      const e = new Date(t.ends_at).getTime();
      return e > nowMs && e <= weekOut;
    });
  }, [publishedTasks, nowMs]);

  const tasksOutOfSlots = useMemo(
    () =>
      publishedTasks.filter(
        (t) => t.max_completions > 0 && (takenSlotsByTask.get(t.id) || 0) >= t.max_completions
      ),
    [publishedTasks, takenSlotsByTask]
  );

  // Key numbers (including deleted-task history)
  const totalApprovedCompletions = activeApprovedSubs.length + historicalRewardTxns.length;
  const coinsIssued = useMemo(
    () =>
      transactions
        .filter((t) => (t.type === "task_reward" || t.type === "admin_credit") && t.amount > 0)
        .reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [transactions]
  );
  const coinsPaidOut = useMemo(
    () =>
      withdrawals
        .filter((w) => w.status === "paid")
        .reduce((sum, w) => sum + Number(w.amount || 0), 0),
    [withdrawals]
  );
  const coinsOwedToUsers = useMemo(
    () => transactions.reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [transactions]
  );

  // Period change helper (only shown when previous period has data)
  const calcDelta = (timestamps: Array<{ ms: number; val?: number }>) => {
    let cur = 0;
    let prev = 0;
    for (const item of timestamps) {
      const v = item.val ?? 1;
      if (item.ms >= startMs && item.ms <= endMs) cur += v;
      else if (item.ms >= prevStartMs && item.ms < startMs) prev += v;
    }
    if (prev === 0) return cur > 0 ? `+${formatCoins(cur)} in period` : null;
    const diff = cur - prev;
    return `${diff >= 0 ? "+" : ""}${formatCoins(diff)} vs prev. period`;
  };

  const completionTimestamps = useMemo(
    () => [
      ...activeApprovedSubs.map((s) => ({
        ms: new Date(s.reviewed_at || s.started_at).getTime(),
      })),
      ...historicalRewardTxns.map((t) => ({ ms: new Date(t.created_at).getTime() })),
    ],
    [activeApprovedSubs, historicalRewardTxns]
  );

  const usersDelta = useMemo(
    () => calcDelta(users.map((u) => ({ ms: new Date(u.created_at).getTime() }))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [users, startMs, endMs, prevStartMs]
  );
  const completionsDelta = useMemo(
    () => calcDelta(completionTimestamps),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [completionTimestamps, startMs, endMs, prevStartMs]
  );
  const coinsIssuedDelta = useMemo(
    () =>
      calcDelta(
        transactions
          .filter((t) => (t.type === "task_reward" || t.type === "admin_credit") && t.amount > 0)
          .map((t) => ({ ms: new Date(t.created_at).getTime(), val: Number(t.amount || 0) }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [transactions, startMs, endMs, prevStartMs]
  );
  const coinsPaidDelta = useMemo(
    () =>
      calcDelta(
        withdrawals
          .filter((w) => w.status === "paid")
          .map((w) => ({
            ms: new Date(w.reviewed_at || w.created_at).getTime(),
            val: Number(w.amount || 0),
          }))
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [withdrawals, startMs, endMs, prevStartMs]
  );

  // Daily chart points
  const chartData = useMemo<DailyMetricPoint[]>(() => {
    const map = new Map<string, DailyMetricPoint>();
    const cursor = new Date(startMs);
    cursor.setHours(0, 0, 0, 0);
    const endDate = new Date(endMs);
    endDate.setHours(0, 0, 0, 0);

    while (cursor.getTime() <= endDate.getTime()) {
      const key = toLocalDateKey(cursor);
      map.set(key, {
        dateKey: key,
        label: cursor.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        fullDate: cursor.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        completions: 0,
        signups: 0,
        coins_issued: 0,
        coins_paid: 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const item of completionTimestamps) {
      const pt = map.get(toLocalDateKey(new Date(item.ms)));
      if (pt) pt.completions += 1;
    }
    for (const u of users) {
      const pt = map.get(toLocalDateKey(u.created_at));
      if (pt) pt.signups += 1;
    }
    for (const t of transactions) {
      if ((t.type === "task_reward" || t.type === "admin_credit") && t.amount > 0) {
        const pt = map.get(toLocalDateKey(t.created_at));
        if (pt) pt.coins_issued += Number(t.amount || 0);
      }
    }
    for (const w of withdrawals) {
      if (w.status === "paid") {
        const pt = map.get(toLocalDateKey(w.reviewed_at || w.created_at));
        if (pt) pt.coins_paid += Number(w.amount || 0);
      }
    }

    return Array.from(map.values());
  }, [startMs, endMs, completionTimestamps, users, transactions, withdrawals]);

  const chartTotal = useMemo(
    () => chartData.reduce((sum, d) => sum + d[chartMetric], 0),
    [chartData, chartMetric]
  );

  // Recent activity
  const allActivity = useMemo<ActivityEvent[]>(() => {
    const events: ActivityEvent[] = [];
    for (const u of users.slice(0, 12)) {
      events.push({
        id: `u-${u.id}`,
        category: "users",
        kind: "signup",
        userName: u.full_name || u.email,
        taskTitle: null,
        timestamp: u.created_at,
        detail: "Signed up",
        href: "/admin/users",
      });
    }
    for (const s of submissions.slice(0, 20)) {
      const uName = userMap.get(s.user_id)?.full_name || "User";
      const tTitle = taskMap.get(s.task_id)?.title || "Task";
      if (s.status === "under_review") {
        events.push({
          id: `sr-${s.id}`,
          category: "proofs",
          kind: "submitted",
          userName: uName,
          taskTitle: tTitle,
          timestamp: s.submitted_at || s.started_at,
          detail: "Submitted proof",
          href: "/admin/completions",
        });
      } else if (s.status === "completed") {
        events.push({
          id: `sc-${s.id}`,
          category: "proofs",
          kind: "approved",
          userName: uName,
          taskTitle: tTitle,
          timestamp: s.reviewed_at || s.started_at,
          detail: "Proof approved",
          href: "/admin/completions",
        });
      } else if (s.status === "rejected") {
        events.push({
          id: `sx-${s.id}`,
          category: "proofs",
          kind: "rejected",
          userName: uName,
          taskTitle: tTitle,
          timestamp: s.reviewed_at || s.started_at,
          detail: "Proof rejected",
          href: "/admin/completions",
        });
      }
    }
    for (const w of withdrawals.slice(0, 10)) {
      const uName = userMap.get(w.user_id)?.full_name || "User";
      events.push({
        id: `w-${w.id}`,
        category: "withdrawals",
        kind: "withdrawal",
        userName: uName,
        taskTitle: null,
        timestamp: w.reviewed_at || w.created_at,
        detail: `Withdrawal ${w.status} (${formatCoins(w.amount)} coins)`,
        href: "/admin/withdrawals",
      });
    }
    return events
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 24);
  }, [users, submissions, withdrawals, userMap, taskMap]);

  const filteredActivity = useMemo(
    () =>
      (activityFilter === "all"
        ? allActivity
        : allActivity.filter((e) => e.category === activityFilter)
      ).slice(0, 8),
    [allActivity, activityFilter]
  );

  // Top tasks & most active users
  const topTasks = useMemo(() => {
    return tasks
      .map((t) => {
        const completed = submissions.filter(
          (s) => s.task_id === t.id && s.status === "completed"
        ).length;
        const used = takenSlotsByTask.get(t.id) || 0;
        return { ...t, completed, used };
      })
      .sort((a, b) => b.completed - a.completed || b.used - a.used)
      .slice(0, 5);
  }, [tasks, submissions, takenSlotsByTask]);

  const topUsers = useMemo(() => {
    const earnedMap = new Map<string, number>();
    for (const t of transactions) {
      if ((t.type === "task_reward" || t.type === "admin_credit") && t.amount > 0) {
        earnedMap.set(t.user_id, (earnedMap.get(t.user_id) || 0) + Number(t.amount || 0));
      }
    }
    return users
      .map((u) => ({ ...u, earned: earnedMap.get(u.id) || 0 }))
      .filter((u) => u.earned > 0)
      .sort((a, b) => b.earned - a.earned)
      .slice(0, 5);
  }, [users, transactions]);

  // Review Queue actions
  const handleApproveProof = async () => {
    if (!reviewSub || reviewBusy) return;
    setReviewBusy(true);
    const res = await approveSubmissionAction(reviewSub.id);
    setReviewBusy(false);
    if (!res.success) {
      toast.error(res.error || "Could not approve proof");
      return;
    }
    toast.success("Proof approved and coins credited");
    setReviewSub(null);
    void reloadAll();
    router.refresh();
  };

  const handleRejectProof = async () => {
    if (!reviewSub || reviewBusy) return;
    if (rejectReason.trim().length < 3) {
      toast.error("Please select or enter a rejection reason.");
      return;
    }
    setReviewBusy(true);
    const res = await rejectSubmissionAction({
      submissionId: reviewSub.id,
      reason: rejectReason.trim(),
    });
    setReviewBusy(false);
    if (!res.success) {
      toast.error(res.error || "Could not reject proof");
      return;
    }
    toast.success("Proof rejected");
    setReviewSub(null);
    setRejectMode(false);
    setRejectReason("");
    void reloadAll();
    router.refresh();
  };

  const attentionItems = [
    {
      label: "Proofs to review",
      count: pendingProofs.length,
      meta: pendingProofs[0]
        ? `Oldest ${formatRelative(pendingProofs[0].submitted_at || pendingProofs[0].started_at, nowMs)}`
        : null,
      href: "/admin/completions",
      tone: "warning" as const,
    },
    {
      label: "Withdrawals to pay",
      count: openWithdrawals.length,
      meta:
        openWithdrawals.length > 0
          ? `${formatCoins(openWithdrawalCoins)} coins · Oldest ${formatRelative(openWithdrawals[0].created_at, nowMs)}`
          : null,
      href: "/admin/withdrawals",
      tone: "cta" as const,
    },
    {
      label: "Pending user approvals",
      count: pendingUsers.length,
      meta: pendingUsers[0] ? `Oldest ${formatRelative(pendingUsers[0].created_at, nowMs)}` : null,
      href: "/admin/users",
      tone: "warning" as const,
    },
    {
      label: "Tasks ending soon",
      count: tasksEndingSoon.length,
      meta: tasksEndingSoon.length > 0 ? "Ending within 7 days" : null,
      href: "/admin/tasks",
      tone: "default" as const,
    },
    {
      label: "Tasks out of slots",
      count: tasksOutOfSlots.length,
      meta: tasksOutOfSlots.length > 0 ? "All slots taken" : null,
      href: "/admin/tasks",
      tone: "default" as const,
    },
  ].filter((a) => a.count > 0);

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      {/* 1. Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Admin dashboard
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            See what needs action, what is owed to users, and platform growth at a glance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-border-subtle bg-surface p-1">
            {(["7", "30", "90", "custom"] as DateRangePreset[]).map((val) => {
              const active = rangePreset === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => updateRangeUrl({ range: val })}
                  className={cn(
                    "min-h-[34px] rounded-[7px] px-3 text-[12px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                    active ? "bg-aegean text-white" : "text-muted-text hover:text-ink"
                  )}
                >
                  {val === "custom" ? "Custom" : `${val}d`}
                </button>
              );
            })}
          </div>

          <Button asChild variant="cta" className="min-h-[42px]">
            <Link href="/admin/tasks/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add task
            </Link>
          </Button>
        </div>
      </div>

      {rangePreset === "custom" && (
        <div className="flex flex-wrap items-end gap-3 rounded-[12px] border border-border-subtle bg-surface p-3.5">
          <div className="space-y-1">
            <Label htmlFor="dash-from" className="text-[12px]">
              From
            </Label>
            <Input
              id="dash-from"
              type="date"
              value={customFrom}
              onChange={(e) => updateRangeUrl({ range: "custom", from: e.target.value || null })}
              className="h-9 w-[160px]"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="dash-to" className="text-[12px]">
              To
            </Label>
            <Input
              id="dash-to"
              type="date"
              value={customTo}
              onChange={(e) => updateRangeUrl({ range: "custom", to: e.target.value || null })}
              className="h-9 w-[160px]"
            />
          </div>
        </div>
      )}

      {/* 2. Needs attention */}
      <section aria-label="Needs attention" className="space-y-2.5">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-muted-text">
          Needs attention
        </h2>
        {attentionItems.length === 0 ? (
          <Card className="flex items-center gap-2.5 border-success/25 bg-success-tint/50 px-4 py-3 text-[14px] font-medium text-success-text">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            All caught up — nothing pending right now.
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {attentionItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  "group flex flex-col justify-between gap-2 rounded-[12px] border p-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                  item.tone === "cta"
                    ? "border-terracotta/30 bg-terracotta/5 hover:border-terracotta"
                    : item.tone === "warning"
                      ? "border-attention-text/30 bg-attention-bg hover:border-attention-text/60"
                      : "border-border-subtle bg-surface hover:border-aegean"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-ink">{item.label}</span>
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-surface px-2 text-[12px] font-bold tabular-nums text-ink shadow-xs">
                    {item.count}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[12px] text-muted-text">
                  <span className="truncate">{item.meta || "Review now"}</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 shrink-0 text-aegean transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Errors if any */}
      {(errors.users || errors.tasks || errors.submissions || errors.transactions || errors.withdrawals) && (
        <SectionError
          message={
            errors.users ||
            errors.tasks ||
            errors.submissions ||
            errors.transactions ||
            errors.withdrawals ||
            "Some dashboard data could not be loaded."
          }
          onRetry={() => void reloadAll()}
        />
      )}

      {/* 3. Key numbers (6 cards) */}
      <section aria-label="Key numbers" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Link
          href="/admin/users"
          className="rounded-[12px] border border-border-subtle bg-surface p-4 transition-colors hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[12px] font-medium">Total users</span>
            <Users className="h-4 w-4 text-aegean" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums text-ink">{users.length}</p>
          {usersDelta && <p className="mt-0.5 text-[11px] text-muted-text">{usersDelta}</p>}
        </Link>

        <Link
          href="/admin/tasks"
          className="rounded-[12px] border border-border-subtle bg-surface p-4 transition-colors hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[12px] font-medium">Published tasks</span>
            <ListTodo className="h-4 w-4 text-aegean" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums text-ink">
            {publishedTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-text">
            {tasks.length} total created
          </p>
        </Link>

        <Link
          href="/admin/completions"
          className="rounded-[12px] border border-border-subtle bg-surface p-4 transition-colors hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[12px] font-medium">Approved completions</span>
            <FileCheck className="h-4 w-4 text-success-text" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums text-ink">
            {totalApprovedCompletions}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-text">
            {completionsDelta || `${historicalRewardTxns.length} from deleted tasks`}
          </p>
        </Link>

        <div className="relative rounded-[12px] border border-border-subtle bg-surface p-4">
          <div className="flex items-center justify-between text-muted-text">
            <span className="inline-flex items-center gap-1 text-[12px] font-medium">
              Coins issued
              <button
                type="button"
                aria-label="How coins issued is calculated"
                onClick={() => setCoinsInfoOpen((o) => !o)}
                onBlur={() => setCoinsInfoOpen(false)}
                className="rounded-full text-muted-text hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
              >
                <Info className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
            <Coins className="h-4 w-4 text-terracotta" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums text-ink">
            {formatCoins(coinsIssued)}
          </p>
          {coinsIssuedDelta && (
            <p className="mt-0.5 text-[11px] text-muted-text">{coinsIssuedDelta}</p>
          )}
          {coinsInfoOpen && (
            <div className="absolute left-2 right-2 top-11 z-20 rounded-[8px] border border-border-subtle bg-ink px-3 py-2 text-[11px] leading-snug text-white shadow-lg">
              Sum of all task rewards (including deleted tasks) and admin credits in the wallet
              ledger.
            </div>
          )}
        </div>

        <Link
          href="/admin/withdrawals"
          className="rounded-[12px] border border-border-subtle bg-surface p-4 transition-colors hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[12px] font-medium">Coins paid out</span>
            <Banknote className="h-4 w-4 text-success-text" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums text-success-text">
            {formatCoins(coinsPaidOut)}
          </p>
          {coinsPaidDelta && <p className="mt-0.5 text-[11px] text-muted-text">{coinsPaidDelta}</p>}
        </Link>

        <Link
          href="/admin/withdrawals"
          className="rounded-[12px] border border-border-subtle bg-surface p-4 transition-colors hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <div className="flex items-center justify-between text-muted-text">
            <span className="text-[12px] font-medium">Coins owed</span>
            <Wallet className="h-4 w-4 text-warning-text" aria-hidden="true" />
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums text-ink">
            {formatCoins(Math.max(0, coinsOwedToUsers))}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-text">
            {openWithdrawalCoins > 0
              ? `+${formatCoins(openWithdrawalCoins)} in open requests`
              : "In user wallets"}
          </p>
        </Link>
      </section>

      {/* 4. Left (2/3): Platform activity + Review queue | Right (1/3): Recent activity */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <Card>
            <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-[17px]">Platform activity</CardTitle>
                <CardDescription>
                  {formatCoins(chartTotal)}{" "}
                  {chartMetric === "completions"
                    ? pluralize(chartTotal, "completion")
                    : chartMetric === "signups"
                      ? pluralize(chartTotal, "signup")
                      : "coins"}{" "}
                  in last {rangeDays} {pluralize(rangeDays, "day")}
                </CardDescription>
              </div>

              <div className="flex flex-wrap gap-1 rounded-[9px] border border-border-subtle bg-background p-1">
                {(
                  [
                    { key: "completions", label: "Completions" },
                    { key: "signups", label: "Signups" },
                    { key: "coins_issued", label: "Coins issued" },
                    { key: "coins_paid", label: "Coins paid" },
                  ] as Array<{ key: ChartMetric; label: string }>
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setChartMetric(m.key)}
                    className={cn(
                      "rounded-[6px] px-2.5 py-1 text-[12px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                      chartMetric === m.key
                        ? "bg-surface text-aegean shadow-xs"
                        : "text-muted-text hover:text-ink"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="pt-1">
              <CompletionsChart data={chartData} metric={chartMetric} rangeDays={rangeDays} />
            </CardContent>
          </Card>

          {/* 5. Review Queue stacked directly below Platform activity */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="text-[17px]">Review queue</CardTitle>
                <CardDescription>5 oldest submitted proofs waiting for action.</CardDescription>
              </div>
              <Link
                href="/admin/completions"
                className="text-[13px] font-semibold text-aegean hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {pendingProofs.length === 0 ? (
                <p className="py-5 text-center text-[13px] text-muted-text">
                  All proofs have been reviewed.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle text-[12px] text-muted-text">
                        <th className="pb-2 pr-3 font-medium">User</th>
                        <th className="pb-2 pr-3 font-medium">Task</th>
                        <th className="pb-2 pr-4 text-right font-medium">Coins</th>
                        <th className="pb-2 pr-3 font-medium">Waiting</th>
                        <th className="pb-2 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {pendingProofs.slice(0, 5).map((s) => {
                        const u = userMap.get(s.user_id);
                        const t = taskMap.get(s.task_id);
                        return (
                          <tr key={s.id} className="hover:bg-background/50">
                            <td className="py-3 pr-3 font-semibold text-ink">
                              {u?.full_name || "User"}
                            </td>
                            <td className="max-w-[220px] truncate py-3 pr-3 text-muted-text">
                              {t?.title || "Task"}
                            </td>
                            <td className="py-3 pr-4 text-right font-semibold tabular-nums text-terracotta">
                              +{formatCoins(t?.coin_reward || 0)}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-3 text-muted-text">
                              {formatRelative(s.submitted_at || s.started_at, nowMs)}
                            </td>
                            <td className="py-3 text-right">
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => {
                                  setReviewSub(s);
                                  setRejectMode(false);
                                  setRejectReason("");
                                }}
                              >
                                Review
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="flex flex-col lg:col-span-4">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-[17px]">Recent activity</CardTitle>
              <Link
                href="/admin/notifications"
                className="text-[12px] font-semibold text-aegean hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {(["all", "proofs", "users", "withdrawals"] as ActivityFilter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setActivityFilter(f)}
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition-colors",
                    activityFilter === f
                      ? "bg-aegean text-white"
                      : "bg-background text-muted-text hover:text-ink"
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="flex-1 pt-1">
            {filteredActivity.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted-text">
                No recent activity for this filter.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {filteredActivity.map((ev) => (
                  <li key={ev.id}>
                    <Link
                      href={ev.href}
                      className="flex items-start gap-2.5 py-2.5 text-[13px] transition-colors hover:text-aegean"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                          ev.kind === "approved"
                            ? "bg-success-tint text-success-text"
                            : ev.kind === "rejected"
                              ? "bg-error-tint text-error-text"
                              : ev.kind === "withdrawal"
                                ? "bg-terracotta/10 text-terracotta"
                                : ev.kind === "signup"
                                  ? "bg-blue-50 text-blue-700"
                                  : "bg-aegean-tint text-aegean"
                        )}
                      >
                        {ev.kind === "approved" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : ev.kind === "rejected" ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : ev.kind === "withdrawal" ? (
                          <Wallet className="h-3.5 w-3.5" />
                        ) : ev.kind === "signup" ? (
                          <UserPlus className="h-3.5 w-3.5" />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink">{ev.userName}</p>
                        <p
                          className="truncate text-[12px] text-muted-text"
                          title={ev.taskTitle || ev.detail}
                        >
                          {ev.detail}
                          {ev.taskTitle ? ` · ${ev.taskTitle}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-text">
                        {formatRelative(ev.timestamp, nowMs)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 6. More insights */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[17px]">Top tasks</CardTitle>
            <CardDescription>Ranked by approved completions and slots used.</CardDescription>
          </CardHeader>
          <CardContent>
            {topTasks.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted-text">No tasks yet.</p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {topTasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{t.title}</p>
                      <p className="text-[11px] text-muted-text">
                        Slots used: {t.used} / {t.max_completions}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums text-aegean">
                      {t.completed} {pluralize(t.completed, "done")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[17px]">Most active users</CardTitle>
            <CardDescription>Highest lifetime coins earned.</CardDescription>
          </CardHeader>
          <CardContent>
            {topUsers.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted-text">
                No coin earnings yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {topUsers.map((u) => (
                  <li key={u.id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{u.full_name || u.email}</p>
                      <p className="truncate text-[11px] text-muted-text">{u.email}</p>
                    </div>
                    <span className="shrink-0 font-bold tabular-nums text-terracotta">
                      {formatCoins(u.earned)} coins
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Review Queue Side Drawer */}
      <DialogPrimitive.Root
        open={Boolean(reviewSub)}
        onOpenChange={(open) => {
          if (!open && !reviewBusy) {
            setReviewSub(null);
            setRejectMode(false);
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-border-subtle bg-surface shadow-xl focus:outline-none">
            {reviewSub && (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
                  <div className="min-w-0">
                    <DialogPrimitive.Title className="text-[18px] font-bold text-ink">
                      Review proof
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="truncate text-[13px] text-muted-text">
                      {userMap.get(reviewSub.user_id)?.full_name || "User"} ·{" "}
                      {taskMap.get(reviewSub.task_id)?.title || "Task"}
                    </DialogPrimitive.Description>
                  </div>
                  <DialogPrimitive.Close
                    disabled={reviewBusy}
                    aria-label="Close review drawer"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </DialogPrimitive.Close>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  <div className="flex items-center justify-between rounded-[10px] border border-border-subtle bg-background px-3.5 py-2.5 text-[13px]">
                    <span className="inline-flex items-center gap-1.5 text-muted-text">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      Submitted {formatDateTime(reviewSub.submitted_at || reviewSub.started_at)}
                    </span>
                    <span className="font-bold text-terracotta">
                      +{formatCoins(taskMap.get(reviewSub.task_id)?.coin_reward || 0)} coins
                    </span>
                  </div>

                  {reviewSub.proof_text ? (
                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
                        Submitted text
                      </p>
                      <p className="whitespace-pre-wrap break-words rounded-[10px] border border-border-subtle bg-background/60 p-3 text-[14px] text-ink">
                        {reviewSub.proof_text}
                      </p>
                      {extractUrls(reviewSub.proof_text).map((url) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex max-w-full items-center gap-1.5 text-[12px] font-semibold text-aegean hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{url}</span>
                        </a>
                      ))}
                    </div>
                  ) : null}

                  {getProofSrc(reviewSub.proof_path) ? (
                    <div className="space-y-2">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
                        Submitted image
                      </p>
                      <a
                        href={getProofSrc(reviewSub.proof_path)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block overflow-hidden rounded-[10px] border border-border-subtle bg-background"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getProofSrc(reviewSub.proof_path)!}
                          alt="Submitted task proof"
                          className="max-h-[300px] w-full object-contain"
                        />
                      </a>
                    </div>
                  ) : (
                    <p className="inline-flex items-center gap-1.5 text-[12px] text-muted-text">
                      <FileImage className="h-4 w-4" aria-hidden="true" />
                      No image uploaded
                    </p>
                  )}

                  {rejectMode && (
                    <div className="space-y-2 rounded-[10px] border border-error-text/25 bg-error-tint/60 p-3.5">
                      <Label htmlFor="quick-reject-reason">Rejection reason (required)</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {PROOF_REJECT_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setRejectReason(preset)}
                            className="rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-text hover:border-aegean hover:text-ink"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <Textarea
                        id="quick-reject-reason"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Explain clearly what needs to be fixed..."
                        className="bg-surface"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-3.5">
                  {rejectMode ? (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={reviewBusy}
                        onClick={() => setRejectMode(false)}
                      >
                        Back
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        isLoading={reviewBusy}
                        disabled={reviewBusy}
                        onClick={() => void handleRejectProof()}
                      >
                        Confirm reject
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={reviewBusy}
                        onClick={() => setRejectMode(true)}
                      >
                        Reject
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        isLoading={reviewBusy}
                        disabled={reviewBusy}
                        onClick={() => void handleApproveProof()}
                      >
                        Approve &amp; credit coins
                      </Button>
                    </>
                  )}
                </div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
