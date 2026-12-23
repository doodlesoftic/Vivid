"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  FileCheck,
  ListTodo,
  PlayCircle,
  Plus,
  RefreshCw,
  Send,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  CompletionsChart,
  type DailyCompletionPoint,
} from "@/components/admin/completions-chart";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCoins } from "@/lib/utils";

export type DateRangeDays = 7 | 30 | 90;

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
  created_at: string;
}

export interface DashboardSubmissionRow {
  id: string;
  task_id: string;
  user_id: string;
  status: string;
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
  created_at: string;
}

export interface DashboardInitialErrors {
  users?: string | null;
  tasks?: string | null;
  submissions?: string | null;
  transactions?: string | null;
}

interface AdminDashboardClientProps {
  initialUsers: DashboardUserRow[];
  initialTasks: DashboardTaskRow[];
  initialSubmissions: DashboardSubmissionRow[];
  initialTransactions: DashboardTxnRow[];
  initialErrors?: DashboardInitialErrors;
}

interface ActivityEvent {
  id: string;
  kind: "signup" | "started" | "submitted" | "approved" | "rejected" | "cancelled";
  userName: string;
  taskTitle: string | null;
  timestamp: string;
  detail: string;
}

function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatRelativeTime(iso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} ${pluralize(diffHours, "hr", "hrs")} ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ${pluralize(diffDays, "day")} ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function isCancelledSubmission(sub: DashboardSubmissionRow): boolean {
  return (
    sub.status === "rejected" &&
    Boolean(sub.reject_reason?.toLowerCase().startsWith("cancelled by user"))
  );
}

function SectionError({
  message,
  onRetry,
  retrying,
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 rounded-[10px] border border-error-text/25 bg-error-tint p-4 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-2.5 text-[14px] text-error-text">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={onRetry}
        isLoading={retrying}
        className="border-error-text/30 text-error-text hover:bg-white"
      >
        {!retrying && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        Try again
      </Button>
    </div>
  );
}

const DATE_RANGES: Array<{ value: DateRangeDays; label: string }> = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
];

export function AdminDashboardClient({
  initialUsers,
  initialTasks,
  initialSubmissions,
  initialTransactions,
  initialErrors = {},
}: AdminDashboardClientProps) {
  const [rangeDays, setRangeDays] = useState<DateRangeDays>(30);
  const [users, setUsers] = useState<DashboardUserRow[]>(initialUsers);
  const [tasks, setTasks] = useState<DashboardTaskRow[]>(initialTasks);
  const [submissions, setSubmissions] = useState<DashboardSubmissionRow[]>(initialSubmissions);
  const [transactions, setTransactions] = useState<DashboardTxnRow[]>(initialTransactions);

  const [errors, setErrors] = useState<DashboardInitialErrors>(initialErrors);
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  // Use client mount so local timezone chart bucketing and relative timestamps avoid hydration mismatch
  useEffect(() => {
    setHydrated(true);
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoadingMap((prev) => ({ ...prev, users: true }));
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, status, created_at")
        .eq("role", "user")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setUsers(data ?? []);
      setErrors((prev) => ({ ...prev, users: null }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        users: err instanceof Error ? err.message : "Could not load users.",
      }));
    } finally {
      setLoadingMap((prev) => ({ ...prev, users: false }));
    }
  }, []);

  const fetchTasks = useCallback(async () => {
    setLoadingMap((prev) => ({ ...prev, tasks: true }));
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("tasks")
        .select("id, title, status, coin_reward, max_completions, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setTasks(data ?? []);
      setErrors((prev) => ({ ...prev, tasks: null }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        tasks: err instanceof Error ? err.message : "Could not load tasks.",
      }));
    } finally {
      setLoadingMap((prev) => ({ ...prev, tasks: false }));
    }
  }, []);

  const fetchSubmissions = useCallback(async () => {
    setLoadingMap((prev) => ({ ...prev, submissions: true }));
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("task_submissions")
        .select("id, task_id, user_id, status, reject_reason, started_at, submitted_at, reviewed_at")
        .order("started_at", { ascending: false });
      if (error) throw error;
      setSubmissions(data ?? []);
      setErrors((prev) => ({ ...prev, submissions: null }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        submissions: err instanceof Error ? err.message : "Could not load submissions.",
      }));
    } finally {
      setLoadingMap((prev) => ({ ...prev, submissions: false }));
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoadingMap((prev) => ({ ...prev, transactions: true }));
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("wallet_transactions")
        .select("id, user_id, submission_id, amount, type, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setTransactions(data ?? []);
      setErrors((prev) => ({ ...prev, transactions: null }));
    } catch (err) {
      setErrors((prev) => ({
        ...prev,
        transactions: err instanceof Error ? err.message : "Could not load coin transactions.",
      }));
    } finally {
      setLoadingMap((prev) => ({ ...prev, transactions: false }));
    }
  }, []);

  const retryAll = useCallback(() => {
    void Promise.all([fetchUsers(), fetchTasks(), fetchSubmissions(), fetchTransactions()]);
  }, [fetchUsers, fetchTasks, fetchSubmissions, fetchTransactions]);

  // Realtime updates for approvals, proofs, coins, and activity
  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      return;
    }
    const supabase = createClient();
    const channel = supabase
      .channel("vivid-admin-dashboard-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
        void fetchUsers();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        void fetchTasks();
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "task_submissions" },
        () => {
          void fetchSubmissions();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wallet_transactions" },
        () => {
          void fetchTransactions();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [fetchUsers, fetchTasks, fetchSubmissions, fetchTransactions]);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const cutoffMs = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (rangeDays - 1));
    return start.getTime();
  }, [rangeDays]);

  // Core counts (all-time totals + selected period deltas)
  const metrics = useMemo(() => {
    const pendingUsers = users.filter((u) => u.status === "pending").length;
    const newUsersInPeriod = users.filter(
      (u) => new Date(u.created_at).getTime() >= cutoffMs
    ).length;

    const publishedTasks = tasks.filter((t) => t.status === "published");
    const newTasksInPeriod = publishedTasks.filter(
      (t) => new Date(t.created_at).getTime() >= cutoffMs
    ).length;

    const pendingProofs = submissions.filter((s) => s.status === "under_review").length;
    const approvedSubs = submissions.filter((s) => s.status === "completed");
    const approvedInPeriod = approvedSubs.filter(
      (s) => s.reviewed_at && new Date(s.reviewed_at).getTime() >= cutoffMs
    ).length;

    const positiveTxns = transactions.filter((t) => Number(t.amount) > 0);
    const coinsIssued = positiveTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const coinsInPeriod = positiveTxns
      .filter((t) => new Date(t.created_at).getTime() >= cutoffMs)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const activeSubsCoins = approvedSubs.reduce(
      (sum, s) => sum + Number(taskMap.get(s.task_id)?.coin_reward || 0),
      0
    );
    const deletedTaskCoinsDiff = coinsIssued - activeSubsCoins;

    return {
      totalUsers: users.length,
      pendingUsers,
      newUsersInPeriod,
      publishedTasksCount: publishedTasks.length,
      newTasksInPeriod,
      pendingProofs,
      approvedCount: approvedSubs.length,
      approvedInPeriod,
      coinsIssued,
      coinsInPeriod,
      deletedTaskCoinsDiff,
    };
  }, [users, tasks, submissions, transactions, cutoffMs, taskMap]);

  // Daily chart grouped strictly in the admin's local timezone
  const chartData: DailyCompletionPoint[] = useMemo(() => {
    const countsByDay = new Map<string, number>();
    const coinsByDay = new Map<string, number>();

    for (const s of submissions) {
      if (s.status !== "completed" || !s.reviewed_at) continue;
      const key = toLocalDateKey(new Date(s.reviewed_at));
      countsByDay.set(key, (countsByDay.get(key) || 0) + 1);
    }

    for (const t of transactions) {
      const amt = Number(t.amount || 0);
      if (amt <= 0) continue;
      const key = toLocalDateKey(new Date(t.created_at));
      coinsByDay.set(key, (coinsByDay.get(key) || 0) + amt);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Array.from({ length: rangeDays }).map((_, i) => {
      const day = new Date(today);
      day.setDate(today.getDate() - (rangeDays - 1 - i));
      const key = toLocalDateKey(day);
      return {
        dateKey: key,
        label: day.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        fullDate: day.toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        count: countsByDay.get(key) || 0,
        coins: coinsByDay.get(key) || 0,
      };
    });
  }, [submissions, transactions, rangeDays]);

  // Latest 8 events across signup, task started, proof submitted, approved, rejected, cancelled
  const recentActivity: ActivityEvent[] = useMemo(() => {
    const events: ActivityEvent[] = [];

    for (const u of users) {
      events.push({
        id: `signup-${u.id}`,
        kind: "signup",
        userName: u.full_name || u.email,
        taskTitle: null,
        timestamp: u.created_at,
        detail: "Signed up",
      });
    }

    for (const s of submissions) {
      const userName = userMap.get(s.user_id)?.full_name || "Unknown user";
      const taskTitle = taskMap.get(s.task_id)?.title || "Task";

      events.push({
        id: `started-${s.id}`,
        kind: "started",
        userName,
        taskTitle,
        timestamp: s.started_at,
        detail: "Started task",
      });

      if (s.submitted_at) {
        events.push({
          id: `submitted-${s.id}`,
          kind: "submitted",
          userName,
          taskTitle,
          timestamp: s.submitted_at,
          detail: "Submitted proof",
        });
      }

      if (s.reviewed_at && s.status === "completed") {
        events.push({
          id: `approved-${s.id}`,
          kind: "approved",
          userName,
          taskTitle,
          timestamp: s.reviewed_at,
          detail: "Proof approved",
        });
      } else if (s.reviewed_at && s.status === "rejected") {
        const cancelled = isCancelledSubmission(s);
        events.push({
          id: `${cancelled ? "cancelled" : "rejected"}-${s.id}`,
          kind: cancelled ? "cancelled" : "rejected",
          userName,
          taskTitle,
          timestamp: s.reviewed_at,
          detail: cancelled ? "Cancelled task" : "Proof rejected",
        });
      }
    }

    return events
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [users, submissions, userMap, taskMap]);

  // Task performance table
  const taskPerformance = useMemo(() => {
    return tasks.map((task) => {
      const taskSubs = submissions.filter((s) => s.task_id === task.id);
      const started = taskSubs.length;
      const submitted = taskSubs.filter(
        (s) => s.submitted_at !== null || s.status === "under_review" || s.status === "completed"
      ).length;
      const approved = taskSubs.filter((s) => s.status === "completed").length;
      const cancelled = taskSubs.filter(isCancelledSubmission).length;
      const slotsFilled = taskSubs.filter(
        (s) => s.status === "under_review" || s.status === "completed"
      ).length;

      return {
        id: task.id,
        title: task.title,
        status: task.status,
        started,
        submitted,
        approved,
        cancelled,
        slotsFilled,
        maxCompletions: task.max_completions,
      };
    });
  }, [tasks, submissions]);

  // Top 5 users by coins earned
  const topUsers = useMemo(() => {
    const coinsByUser = new Map<string, number>();
    for (const t of transactions) {
      const amt = Number(t.amount || 0);
      if (amt <= 0) continue;
      coinsByUser.set(t.user_id, (coinsByUser.get(t.user_id) || 0) + amt);
    }

    return users
      .map((u) => ({
        id: u.id,
        fullName: u.full_name || "Unnamed user",
        email: u.email,
        coins: coinsByUser.get(u.id) || 0,
      }))
      .sort((a, b) => b.coins - a.coins)
      .slice(0, 5);
  }, [users, transactions]);

  const nowMs = hydrated ? Date.now() : 0;

  const hasAttention = metrics.pendingUsers > 0 || metrics.pendingProofs > 0;
  const statsError = errors.users || errors.tasks || errors.submissions || errors.transactions;

  const activityIcon = (kind: ActivityEvent["kind"]) => {
    switch (kind) {
      case "signup":
        return { Icon: UserPlus, cls: "bg-aegean-tint text-aegean" };
      case "started":
        return { Icon: PlayCircle, cls: "bg-linen-subtle text-muted-text" };
      case "submitted":
        return { Icon: Send, cls: "bg-attention-bg text-attention-text" };
      case "approved":
        return { Icon: CheckCircle2, cls: "bg-success-tint text-success" };
      case "rejected":
        return { Icon: XCircle, cls: "bg-error-tint text-error-text" };
      case "cancelled":
        return { Icon: XCircle, cls: "bg-linen-subtle text-muted-text" };
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Title row */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Admin dashboard
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            See what needs action, platform performance, and recent activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Date range filter"
            className="inline-flex h-10 items-center rounded-[10px] border border-border-subtle bg-surface p-1"
          >
            {DATE_RANGES.map((option) => {
              const active = rangeDays === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setRangeDays(option.value)}
                  aria-pressed={active}
                  className={cn(
                    "h-8 rounded-[8px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                    active
                      ? "bg-aegean text-white font-semibold"
                      : "text-muted-text hover:bg-linen-subtle hover:text-ink"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <Button asChild variant="cta" className="h-10 rounded-[10px] px-4">
            <Link href="/admin/tasks/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add task
            </Link>
          </Button>
        </div>
      </div>

      {/* 2. Needs your attention */}
      <section aria-labelledby="attention-heading">
        {errors.users || errors.submissions ? (
          <SectionError
            message={errors.users || errors.submissions || "Could not load pending items."}
            onRetry={() => {
              if (errors.users) void fetchUsers();
              if (errors.submissions) void fetchSubmissions();
            }}
            retrying={Boolean(loadingMap.users || loadingMap.submissions)}
          />
        ) : hasAttention ? (
          <div className="rounded-[12px] border border-attention-text/25 bg-attention-bg p-4 sm:p-5">
            <h2
              id="attention-heading"
              className="text-[14px] font-semibold text-attention-text"
            >
              Needs your attention
            </h2>
            <div className="mt-3 divide-y divide-attention-text/15">
              {metrics.pendingUsers > 0 && (
                <div className="flex flex-col gap-3 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-[8px] bg-attention-text/15 px-2 text-[14px] font-bold text-attention-text tabular-nums">
                      {metrics.pendingUsers}
                    </span>
                    <p className="text-[14px] font-medium text-ink">
                      {metrics.pendingUsers}{" "}
                      {pluralize(metrics.pendingUsers, "pending user approval")}
                    </p>
                  </div>
                  <Button
                    asChild
                    variant="secondary"
                    size="sm"
                    className="self-start border-attention-text/40 bg-surface text-attention-text hover:bg-white sm:self-auto"
                  >
                    <Link href="/admin/users">Review users</Link>
                  </Button>
                </div>
              )}

              {metrics.pendingProofs > 0 && (
                <div className="flex flex-col gap-3 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-[8px] bg-attention-text/15 px-2 text-[14px] font-bold text-attention-text tabular-nums">
                      {metrics.pendingProofs}
                    </span>
                    <p className="text-[14px] font-medium text-ink">
                      {metrics.pendingProofs}{" "}
                      {pluralize(metrics.pendingProofs, "pending proof")} awaiting review
                    </p>
                  </div>
                  <Button
                    asChild
                    variant="secondary"
                    size="sm"
                    className="self-start border-attention-text/40 bg-surface text-attention-text hover:bg-white sm:self-auto"
                  >
                    <Link href="/admin/completions">Review proofs</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-[12px] border border-border-subtle bg-surface px-4 py-3.5 sm:px-5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-success-tint text-success"
            >
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <div>
              <h2 id="attention-heading" className="text-[14px] font-semibold text-ink">
                You&apos;re all caught up
              </h2>
              <p className="text-[13px] text-muted-text">
                No pending user approvals or proofs awaiting review right now.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* 3. Four compact stat cards */}
      <section aria-label="Platform totals">
        {statsError ? (
          <SectionError
            message={statsError}
            onRetry={retryAll}
            retrying={Object.values(loadingMap).some(Boolean)}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total users"
              value={metrics.totalUsers}
              helperText={`+${formatCoins(metrics.newUsersInPeriod)} in last ${rangeDays} days`}
              href="/admin/users"
              icon={<Users className="h-4 w-4" />}
            />
            <StatCard
              label="Published tasks"
              value={metrics.publishedTasksCount}
              helperText={`${metrics.publishedTasksCount} ${pluralize(
                metrics.publishedTasksCount,
                "published task"
              )} · +${metrics.newTasksInPeriod} in last ${rangeDays} days`}
              href="/admin/tasks"
              icon={<ListTodo className="h-4 w-4" />}
            />
            <StatCard
              label="Approved completions"
              value={metrics.approvedCount}
              helperText={`+${formatCoins(metrics.approvedInPeriod)} in last ${rangeDays} days`}
              href="/admin/completions"
              icon={<FileCheck className="h-4 w-4" />}
            />
            <StatCard
              label="Coins issued"
              value={metrics.coinsIssued}
              helperText={`+${formatCoins(metrics.coinsInPeriod)} in last ${rangeDays} days`}
              href="/admin/users"
              tone="primary"
              icon={<Coins className="h-4 w-4" />}
            />
          </div>
        )}
        {!statsError && metrics.deletedTaskCoinsDiff !== 0 && (
          <p className="mt-2 text-[12px] text-muted-text">
            Wallet ledger shows {formatCoins(metrics.coinsIssued)} coins issued (includes{" "}
            {formatCoins(metrics.deletedTaskCoinsDiff)} coins from previously deleted tasks
            kept in user wallets).
          </p>
        )}
      </section>

      {/* 4. Two columns (2/3 Chart + 1/3 Recent activity) */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle className="text-[18px]">Completions</CardTitle>
            <CardDescription>
              Approved completions per day over the last {rangeDays} days (local time zone).
            </CardDescription>
          </CardHeader>
          <CardContent>
            {errors.submissions || errors.transactions ? (
              <SectionError
                message={
                  errors.submissions || errors.transactions || "Could not load chart data."
                }
                onRetry={() => {
                  if (errors.submissions) void fetchSubmissions();
                  if (errors.transactions) void fetchTransactions();
                }}
                retrying={Boolean(loadingMap.submissions || loadingMap.transactions)}
              />
            ) : !hydrated ? (
              <Skeleton className="h-[260px] w-full rounded-[10px]" />
            ) : (
              <CompletionsChart data={chartData} rangeDays={rangeDays} />
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
            <div>
              <CardTitle className="text-[18px]">Recent activity</CardTitle>
              <CardDescription>Latest 8 platform events.</CardDescription>
            </div>
            <Link
              href="/admin/notifications"
              className="shrink-0 rounded-[6px] px-1 py-0.5 text-[13px] font-medium text-aegean hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {errors.users || errors.submissions ? (
              <SectionError
                message={errors.users || errors.submissions || "Could not load activity."}
                onRetry={() => {
                  if (errors.users) void fetchUsers();
                  if (errors.submissions) void fetchSubmissions();
                }}
                retrying={Boolean(loadingMap.users || loadingMap.submissions)}
              />
            ) : recentActivity.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-muted-text">
                No recent activity yet.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {recentActivity.map((event) => {
                  const { Icon, cls } = activityIcon(event.kind);
                  return (
                    <li key={event.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px]",
                          cls
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-ink">
                          <span className="font-semibold">{event.userName}</span>{" "}
                          <span className="font-normal text-muted-text">
                            · {event.detail}
                          </span>
                        </p>
                        {event.taskTitle && (
                          <p className="truncate text-[12px] text-muted-text">
                            {event.taskTitle}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 text-[12px] text-muted-text tabular-nums">
                        {hydrated ? formatRelativeTime(event.timestamp, nowMs) : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 5. Two columns: Task performance & Top 5 users */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-[18px]">Task performance</CardTitle>
            <CardDescription>
              Progress and filled slots for each task.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {errors.tasks || errors.submissions ? (
              <SectionError
                message={errors.tasks || errors.submissions || "Could not load task performance."}
                onRetry={() => {
                  if (errors.tasks) void fetchTasks();
                  if (errors.submissions) void fetchSubmissions();
                }}
                retrying={Boolean(loadingMap.tasks || loadingMap.submissions)}
              />
            ) : taskPerformance.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-muted-text">
                No tasks created yet.
              </p>
            ) : (
              <>
                {/* Desktop / Tablet table */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle text-muted-text">
                        <th className="pb-2.5 pr-3 font-medium">Task</th>
                        <th className="pb-2.5 px-2 text-right font-medium">Started</th>
                        <th className="pb-2.5 px-2 text-right font-medium">Submitted</th>
                        <th className="pb-2.5 px-2 text-right font-medium">Approved</th>
                        <th className="pb-2.5 px-2 text-right font-medium">Cancelled</th>
                        <th className="pb-2.5 pl-2 text-right font-medium">Slots</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {taskPerformance.map((row) => (
                        <tr key={row.id} className="hover:bg-background/70">
                          <td className="max-w-[200px] py-3 pr-3">
                            <Link
                              href="/admin/tasks"
                              className="block truncate font-medium text-ink hover:text-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                              title={row.title}
                            >
                              {row.title}
                            </Link>
                          </td>
                          <td className="py-3 px-2 text-right text-ink tabular-nums">
                            {row.started}
                          </td>
                          <td className="py-3 px-2 text-right text-ink tabular-nums">
                            {row.submitted}
                          </td>
                          <td className="py-3 px-2 text-right font-medium text-success tabular-nums">
                            {row.approved}
                          </td>
                          <td className="py-3 px-2 text-right text-muted-text tabular-nums">
                            {row.cancelled}
                          </td>
                          <td className="py-3 pl-2 text-right text-ink tabular-nums">
                            {row.slotsFilled}/{row.maxCompletions}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="space-y-3 sm:hidden">
                  {taskPerformance.map((row) => (
                    <Link
                      key={row.id}
                      href="/admin/tasks"
                      className="block rounded-[10px] border border-border-subtle bg-background/50 p-3.5 hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                    >
                      <p className="truncate text-[14px] font-semibold text-ink">
                        {row.title}
                      </p>
                      <dl className="mt-2.5 grid grid-cols-3 gap-2 text-[12px]">
                        <div>
                          <dt className="text-muted-text">Started</dt>
                          <dd className="font-semibold text-ink tabular-nums">{row.started}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-text">Submitted</dt>
                          <dd className="font-semibold text-ink tabular-nums">{row.submitted}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-text">Approved</dt>
                          <dd className="font-semibold text-success tabular-nums">{row.approved}</dd>
                        </div>
                        <div>
                          <dt className="text-muted-text">Cancelled</dt>
                          <dd className="font-semibold text-ink tabular-nums">{row.cancelled}</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-muted-text">Slots filled</dt>
                          <dd className="font-semibold text-ink tabular-nums">
                            {row.slotsFilled} of {row.maxCompletions}
                          </dd>
                        </div>
                      </dl>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-[18px]">Top 5 users</CardTitle>
            <CardDescription>Ranked by total coins earned all-time.</CardDescription>
          </CardHeader>
          <CardContent>
            {errors.users || errors.transactions ? (
              <SectionError
                message={errors.users || errors.transactions || "Could not load top users."}
                onRetry={() => {
                  if (errors.users) void fetchUsers();
                  if (errors.transactions) void fetchTransactions();
                }}
                retrying={Boolean(loadingMap.users || loadingMap.transactions)}
              />
            ) : topUsers.length === 0 ? (
              <p className="py-8 text-center text-[14px] text-muted-text">
                No users yet.
              </p>
            ) : (
              <>
                {/* Desktop / Tablet table */}
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-border-subtle text-muted-text">
                        <th className="w-10 pb-2.5 pr-2 font-medium">#</th>
                        <th className="pb-2.5 px-2 font-medium">User</th>
                        <th className="pb-2.5 pl-2 text-right font-medium">Coins earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {topUsers.map((user, idx) => (
                        <tr key={user.id} className="hover:bg-background/70">
                          <td className="py-3 pr-2 font-semibold text-muted-text tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="max-w-[260px] py-3 px-2">
                            <Link
                              href="/admin/users"
                              className="block rounded-[4px] focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                            >
                              <p className="truncate font-medium text-ink hover:text-aegean">
                                {user.fullName}
                              </p>
                              <p className="truncate text-[12px] text-muted-text">
                                {user.email}
                              </p>
                            </Link>
                          </td>
                          <td className="py-3 pl-2 text-right font-semibold text-aegean tabular-nums">
                            {formatCoins(user.coins)}{" "}
                            <span className="font-normal text-muted-text">
                              {pluralize(user.coins, "coin")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile cards */}
                <div className="space-y-3 sm:hidden">
                  {topUsers.map((user, idx) => (
                    <Link
                      key={user.id}
                      href="/admin/users"
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-border-subtle bg-background/50 p-3.5 hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-aegean-tint text-[12px] font-bold text-aegean tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-ink">
                            {user.fullName}
                          </p>
                          <p className="truncate text-[12px] text-muted-text">
                            {user.email}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[13px] font-semibold text-aegean tabular-nums">
                        {formatCoins(user.coins)}
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
