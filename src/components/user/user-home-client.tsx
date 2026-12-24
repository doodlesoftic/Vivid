"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Coins,
  FileClock,
  ListTodo,
  PlayCircle,
  RefreshCw,
  Send,
  XCircle,
} from "lucide-react";
import { CoinCounter } from "@/components/shared/coin-counter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn, formatCoins, formatDate, formatDateTime, toLocalDateKey } from "@/lib/utils";

export interface HomeTaskCard {
  id: string;
  title: string;
  imagePath: string | null;
  categoryName: string;
  coinReward: number;
  slotsLeft: number;
  endsAt: string;
  endsSoon: boolean;
}

export interface HomeActivityItem {
  id: string;
  kind: "submitted" | "in_review" | "completed" | "rejected";
  title: string;
  coins: number | null;
  timestamp: string;
  href: string;
}

interface UserHomeClientProps {
  firstName: string;
  balance: number;
  earnedThisMonth: number;
  counts: {
    available: number;
    inProgress: number;
    inReview: number;
    completed: number;
    rejected: number;
  };
  firstInProgressTaskId: string | null;
  recommendedTasks: HomeTaskCard[];
  recentActivities: HomeActivityItem[];
  showNewUserSteps: boolean;
  initialError?: string | null;
}

function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

function formatRelative(iso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatDate(iso);
}

function getGroupLabel(iso: string, now: Date): "Today" | "Yesterday" | "Earlier" {
  const key = toLocalDateKey(iso);
  const todayKey = toLocalDateKey(now);
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = toLocalDateKey(yest);
  if (key === todayKey) return "Today";
  if (key === yestKey) return "Yesterday";
  return "Earlier";
}

function activityMeta(kind: HomeActivityItem["kind"]) {
  switch (kind) {
    case "submitted":
      return {
        label: "Submitted",
        Icon: Send,
        cls: "bg-blue-50 text-blue-700",
      };
    case "in_review":
      return {
        label: "In review",
        Icon: FileClock,
        cls: "bg-attention-bg text-attention-text",
      };
    case "completed":
      return {
        label: "Completed",
        Icon: CheckCircle2,
        cls: "bg-success-tint text-success",
      };
    case "rejected":
      return {
        label: "Rejected",
        Icon: XCircle,
        cls: "bg-error-tint text-error-text",
      };
  }
}

export function UserHomeClient({
  firstName,
  balance,
  earnedThisMonth,
  counts,
  firstInProgressTaskId,
  recommendedTasks,
  recentActivities,
  showNewUserSteps,
  initialError = null,
}: UserHomeClientProps) {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  if (initialError) {
    return (
      <Card
        role="alert"
        className="flex flex-col items-start justify-between gap-4 border-error-text/25 bg-error-tint p-6 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error-text" aria-hidden="true" />
          <div>
            <h1 className="text-[18px] font-bold text-ink">Could not load your dashboard</h1>
            <p className="mt-1 text-[14px] text-error-text">{initialError}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.refresh()}
          className="min-h-[44px]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </Button>
      </Card>
    );
  }

  // Dynamic helpful welcome line based on real user state
  const welcomeSubtitle =
    counts.rejected > 0
      ? `${counts.rejected} ${pluralize(counts.rejected, "task needs", "tasks need")} fixing and resubmission.`
      : counts.inReview > 0
        ? `${counts.inReview} ${pluralize(counts.inReview, "proof is", "proofs are")} waiting for review.`
        : counts.inProgress > 0
          ? `You have ${counts.inProgress} ${pluralize(counts.inProgress, "task")} in progress.`
          : counts.available > 0
            ? `${counts.available} ${pluralize(counts.available, "task is", "tasks are")} open for you.`
            : "You're all caught up. Check back soon for new tasks.";

  const flowSteps = [
    {
      label: "Available",
      count: counts.available,
      href: "/tasks",
      Icon: ListTodo,
      activeCls: "text-aegean",
    },
    {
      label: "In progress",
      count: counts.inProgress,
      href: "/my-tasks?tab=in_progress",
      Icon: PlayCircle,
      activeCls: "text-blue-700",
    },
    {
      label: "In review",
      count: counts.inReview,
      href: "/my-tasks?tab=in_review",
      Icon: FileClock,
      activeCls: "text-attention-text",
    },
    {
      label: "Completed",
      count: counts.completed,
      href: "/my-tasks?tab=approved",
      Icon: CheckCircle2,
      activeCls: "text-success",
    },
  ];

  // Group recent activities by Today / Yesterday / Earlier (client-local TZ after mount)
  const now = new Date();
  const nowMs = mounted ? now.getTime() : 0;
  const groupedActivities = (["Today", "Yesterday", "Earlier"] as const)
    .map((label) => ({
      label,
      rows: recentActivities.filter((a) =>
        mounted ? getGroupLabel(a.timestamp, now) === label : label === "Earlier"
      ),
    }))
    .filter((g) => g.rows.length > 0);

  return (
    <div className="space-y-8">
      {/* 2 & 3. Welcome Section + Hero Wallet Card (Wallet appears FIRST on mobile) */}
      <section className="grid items-center gap-6 lg:grid-cols-12">
        <div className="order-2 space-y-4 lg:order-1 lg:col-span-7">
          <div className="space-y-1.5">
            <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[32px]">
              Welcome back, {firstName}
            </h1>
            <p className="text-[15px] text-muted-text">{welcomeSubtitle}</p>
          </div>
          <div>
            <Button asChild variant="cta" size="lg" className="min-h-[44px] rounded-[10px]">
              <Link
                href={
                  firstInProgressTaskId ? `/tasks/${firstInProgressTaskId}` : "/tasks"
                }
              >
                {firstInProgressTaskId ? "Continue task" : "Find a task"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {/* Hero Golden Wallet Card */}
        <Card className="order-1 flex flex-col justify-between gap-4 rounded-[16px] border-[#D49B06] bg-gradient-to-br from-[#FDE68A] via-[#FACC15] to-[#EAB308] p-6 text-[#231900] shadow-lifted lg:order-2 lg:col-span-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[13px] font-semibold text-[#3B2B00]">Coin balance</p>
              <CoinCounter
                value={balance}
                size="lg"
                className="text-[#1F1600] [&_span.type-stat]:text-[40px]"
              />
              <p className="pt-1 text-[13px] font-medium text-[#3B2B00]/90">
                +{formatCoins(earnedThisMonth)} earned this month
              </p>
            </div>
            <Button
              asChild
              className="min-h-[44px] shrink-0 rounded-[10px] bg-[#231900] px-4 font-semibold text-[#FDE68A] transition-colors duration-150 hover:bg-[#3B2B00] focus-visible:ring-2 focus-visible:ring-[#231900]"
            >
              <Link href="/wallet">View wallet</Link>
            </Button>
          </div>
        </Card>
      </section>

      {/* New user onboarding strip (zero coins) */}
      {showNewUserSteps && (
        <section
          aria-label="Getting started"
          className="rounded-[16px] border border-aegean/25 bg-aegean-tint/50 p-5"
        >
          <h2 className="text-[15px] font-semibold text-ink">Start earning in 3 steps</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              { icon: ClipboardList, title: "1. Pick a task", desc: "Choose an open task with clear steps." },
              { icon: Send, title: "2. Submit proof", desc: "Write a short note or add an optional screenshot." },
              { icon: Coins, title: "3. Earn coins", desc: "Coins credit right after admin verification." },
            ].map((step) => (
              <div
                key={step.title}
                className="flex items-start gap-3 rounded-[12px] border border-border-subtle bg-surface p-3.5"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-aegean-tint text-aegean">
                  <step.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-[14px] font-semibold text-ink">{step.title}</p>
                  <p className="mt-0.5 text-[12px] text-muted-text">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Connected Task Status Strip + Rejected set apart */}
      <section aria-label="Task status overview" className="flex flex-col gap-3 lg:flex-row">
        <Card className="flex-1 overflow-x-auto rounded-[16px] p-1.5">
          <div className="flex min-w-max items-center divide-x divide-border-subtle sm:min-w-0 sm:grid sm:grid-cols-4">
            {flowSteps.map((step, idx) => {
              const isZero = step.count === 0;
              return (
                <Link
                  key={step.label}
                  href={step.href}
                  className={cn(
                    "group relative flex min-h-[68px] flex-1 items-center gap-3 rounded-[12px] px-4 py-3 transition-colors duration-150 hover:bg-aegean hover:text-white hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                    isZero && "opacity-60"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-background transition-colors duration-150 group-hover:bg-white/20 group-hover:text-white",
                      step.activeCls
                    )}
                  >
                    <step.Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[22px] font-bold leading-none text-ink tabular-nums transition-colors duration-150 group-hover:text-white">
                      {step.count}
                    </p>
                    <p className="mt-1 whitespace-nowrap text-[12px] font-medium text-muted-text transition-colors duration-150 group-hover:text-white/90">
                      {step.label}
                    </p>
                  </div>
                  {idx < flowSteps.length - 1 && (
                    <ChevronRight
                      aria-hidden="true"
                      className="ml-auto hidden h-4 w-4 shrink-0 text-border-subtle transition-colors duration-150 group-hover:text-white/80 lg:block"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        </Card>

        {/* Rejected set apart */}
        <Link
          href="/my-tasks?tab=rejected"
          className={cn(
            "group flex min-h-[68px] items-center justify-between gap-3 rounded-[16px] border px-5 py-3 transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean lg:min-w-[230px]",
            counts.rejected > 0
              ? "border-error-text/30 bg-error-tint hover:border-error-text"
              : "border-border-subtle bg-surface opacity-60 hover:border-aegean hover:bg-aegean hover:text-white hover:opacity-100"
          )}
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className={cn(
                "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] transition-colors duration-150",
                counts.rejected > 0
                  ? "bg-error-text/15 text-error-text"
                  : "bg-background text-muted-text group-hover:bg-white/20 group-hover:text-white"
              )}
            >
              <XCircle className="h-4 w-4" />
            </span>
            <div>
              <p
                className={cn(
                  "text-[22px] font-bold leading-none text-ink tabular-nums transition-colors duration-150",
                  counts.rejected === 0 && "group-hover:text-white"
                )}
              >
                {counts.rejected}
              </p>
              <p
                className={cn(
                  "mt-1 text-[12px] font-medium text-muted-text transition-colors duration-150",
                  counts.rejected === 0 && "group-hover:text-white/90"
                )}
              >
                Rejected
              </p>
            </div>
          </div>
          {counts.rejected > 0 && (
            <span className="shrink-0 text-[12px] font-semibold text-error-text">
              Fix &amp; resubmit
            </span>
          )}
        </Link>
      </section>

      {/* 5 & 6. Two-thirds Recommended Tasks + One-third Recent Activity */}
      <div className="grid items-start gap-6 lg:grid-cols-3">
        {/* Recommended Tasks (2/3 width on desktop) */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[20px] font-bold tracking-[-0.015em] text-ink">
              Recommended tasks
            </h2>
            <Link
              href="/tasks"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-[8px] px-2 text-[14px] font-medium text-aegean hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
            >
              Browse all
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {recommendedTasks.length === 0 ? (
            <Card className="flex flex-col items-center justify-center border-dashed py-12 text-center">
              <span
                aria-hidden="true"
                className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-aegean-tint text-aegean"
              >
                <ListTodo className="h-5 w-5" />
              </span>
              <p className="text-[15px] font-semibold text-ink">No new tasks available</p>
              <p className="mt-1 max-w-xs text-[13px] text-muted-text">
                Check back soon or review your submitted tasks in My tasks.
              </p>
              <Button asChild variant="secondary" className="mt-4 min-h-[44px]">
                <Link href="/my-tasks">Go to My tasks</Link>
              </Button>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recommendedTasks.map((task) => {
                const onlyOneSlot = task.slotsLeft === 1;
                return (
                  <Link
                    key={task.id}
                    href={`/tasks/${task.id}`}
                    className="group flex h-full flex-col overflow-hidden rounded-[12px] border border-border-subtle bg-surface transition-all duration-150 hover:-translate-y-0.5 hover:border-aegean hover:shadow-lifted focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                  >
                    {/* Fixed 16:10 image area */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border-subtle bg-background">
                      {task.imagePath ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={task.imagePath}
                          alt={task.title}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-aegean-tint text-aegean">
                          <Coins className="h-8 w-8" aria-hidden="true" />
                        </div>
                      )}
                      {(onlyOneSlot || task.endsSoon) && (
                        <span className="absolute top-2 left-2 rounded-full bg-attention-bg px-2.5 py-0.5 text-[11px] font-semibold text-attention-text">
                          {onlyOneSlot ? "Only 1 slot left" : "Ends soon"}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      {/* Most visible item: coin reward */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[17px] font-bold text-scarlet tabular-nums">
                          <Coins className="h-4 w-4" aria-hidden="true" />+
                          {formatCoins(task.coinReward)}
                        </span>
                        <Badge variant="neutral" className="text-[11px]">
                          {task.categoryName}
                        </Badge>
                      </div>

                      <h3 className="mt-2.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-aegean">
                        {task.title}
                      </h3>

                      <div className="mt-auto space-y-3 pt-3">
                        <div className="flex items-center justify-between gap-2 text-[12px] text-muted-text">
                          <span className="tabular-nums">
                            {task.slotsLeft} {pluralize(task.slotsLeft, "slot")} left
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            {formatDate(task.endsAt)}
                          </span>
                        </div>
                        <span className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] border border-aegean bg-surface text-[14px] font-semibold text-aegean transition-colors duration-150 group-hover:bg-aegean group-hover:text-white">
                          View task
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity (1/3 width on desktop) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[20px] font-bold tracking-[-0.015em] text-ink">
              Recent activity
            </h2>
          </div>

          <Card className="p-4">
            {recentActivities.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-[14px] font-medium text-ink">No activity yet</p>
                <p className="mt-1 text-[13px] text-muted-text">
                  Start your first task to track progress here.
                </p>
                <Button asChild variant="secondary" size="sm" className="mt-4 min-h-[44px]">
                  <Link href="/tasks">Find a task</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedActivities.map((group) => (
                  <div key={group.label} className="space-y-1.5">
                    <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-text">
                      {group.label}
                    </p>
                    <ul className="divide-y divide-border-subtle">
                      {group.rows.map((act) => {
                        const { label, Icon, cls } = activityMeta(act.kind);
                        return (
                          <li key={act.id}>
                            <Link
                              href={act.href}
                              className="flex items-start gap-3 rounded-[8px] px-1 py-2.5 transition-colors duration-150 hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                            >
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
                                <p className="line-clamp-2 text-[13px] font-medium leading-snug text-ink">
                                  {act.title}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted-text">
                                  <span>{label}</span>
                                  <span aria-hidden="true">·</span>
                                  <span title={formatDateTime(act.timestamp)}>
                                    {mounted ? formatRelative(act.timestamp, nowMs) : ""}
                                  </span>
                                </p>
                              </div>
                              {act.kind === "completed" && act.coins !== null && (
                                <span className="shrink-0 text-[13px] font-bold text-success tabular-nums">
                                  +{formatCoins(act.coins)}
                                </span>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}

                <div className="border-t border-border-subtle pt-3">
                  <Link
                    href="/my-tasks"
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-[8px] text-[13px] font-semibold text-aegean hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                  >
                    View all
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
