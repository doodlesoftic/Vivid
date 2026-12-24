"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  FileClock,
  FileImage,
  ListTodo,
  PlayCircle,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SubmissionStatus } from "@/lib/constants";
import { cn, formatCoins, formatDate, formatDateTime } from "@/lib/utils";

export type MyTaskTabKey = "in_progress" | "in_review" | "completed" | "rejected";
type SortKey = "newest" | "oldest" | "highest";
type DateRangeKey = "all" | "week" | "month";
type GroupLabel = "Today" | "Yesterday" | "This week" | "Earlier";

export interface MyTaskRowItem {
  id: string;
  taskId: string | null;
  status: SubmissionStatus;
  title: string;
  shortDescription: string;
  categoryName: string;
  imagePath: string | null;
  taskUrl: string | null;
  coins: number;
  /** Primary date used for sorting & grouping (started / submitted / reviewed) */
  activityDate: string;
  startedAt: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  coinsAddedAt: string | null;
  endsAt: string | null;
  proofPath: string | null;
  proofText: string | null;
  rejectReason: string | null;
  isTaskClosed: boolean;
  canResubmit: boolean;
}

const INITIAL_VISIBLE = 20;
const GROUP_ORDER: GroupLabel[] = ["Today", "Yesterday", "This week", "Earlier"];

function normalizeTab(raw: string | null): MyTaskTabKey {
  if (raw === "in_progress" || raw === "in_review" || raw === "rejected") return raw;
  if (raw === "completed" || raw === "approved") return "completed";
  return "in_progress";
}

function getLocalDayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function getDateGroup(iso: string, nowMs: number): GroupLabel {
  const now = new Date(nowMs);
  const d = new Date(iso);
  const todayStart = getLocalDayStart(now);
  const targetStart = getLocalDayStart(d);
  const diffDays = Math.round((todayStart - targetStart) / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "This week";
  return "Earlier";
}

function getDaysLeftLabel(endsAt: string | null, nowMs: number): { text: string; urgent: boolean } | null {
  if (!endsAt) return null;
  const diffMs = new Date(endsAt).getTime() - nowMs;
  if (diffMs <= 0) return { text: "Expired", urgent: true };
  const days = Math.ceil(diffMs / 86_400_000);
  if (days <= 7) {
    return {
      text: days === 1 ? "1 day left" : `${days} days left`,
      urgent: days <= 3,
    };
  }
  return { text: `Due ${formatDate(endsAt)}`, urgent: false };
}

function extractUrls(text: string | null): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s)>,]+/g) ?? [];
  return Array.from(new Set(matches));
}

function getProofImageSrc(proofPath: string | null): string | null {
  if (!proofPath) return null;
  if (proofPath.startsWith("http://") || proofPath.startsWith("https://") || proofPath.startsWith("/")) {
    return proofPath;
  }
  return `/api/proofs/${encodeURIComponent(proofPath)}`;
}

export function MyTasksClient({
  items,
  categories,
  totalCoinsEarned,
  earnedThisMonth,
  pendingCoins,
  defaultTab,
  initialError = null,
  serverNowMs = 0,
}: {
  items: MyTaskRowItem[];
  categories: string[];
  totalCoinsEarned: number;
  earnedThisMonth: number;
  pendingCoins: number;
  defaultTab: MyTaskTabKey;
  initialError?: string | null;
  serverNowMs?: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [nowMs, setNowMs] = useState(serverNowMs);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const rawUrlTab = searchParams.get("tab");
  const activeTab: MyTaskTabKey = rawUrlTab ? normalizeTab(rawUrlTab) : defaultTab;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [dateRange, setDateRange] = useState<DateRangeKey>("all");
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [selectedItem, setSelectedItem] = useState<MyTaskRowItem | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim().toLowerCase());
      setVisibleCount(INITIAL_VISIBLE);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const setTab = (tab: MyTaskTabKey) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", tab);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    setVisibleCount(INITIAL_VISIBLE);
  };

  const tabCounts = useMemo(() => {
    const counts: Record<MyTaskTabKey, number> = {
      in_progress: 0,
      in_review: 0,
      completed: 0,
      rejected: 0,
    };
    for (const item of items) {
      if (item.status === "in_progress") counts.in_progress += 1;
      else if (item.status === "under_review") counts.in_review += 1;
      else if (item.status === "completed") counts.completed += 1;
      else if (item.status === "rejected") counts.rejected += 1;
    }
    return counts;
  }, [items]);

  const tabItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === "in_progress") return item.status === "in_progress";
      if (activeTab === "in_review") return item.status === "under_review";
      if (activeTab === "completed") return item.status === "completed";
      return item.status === "rejected";
    });
  }, [items, activeTab]);

  const hasActiveFilters =
    debouncedQuery.length > 0 || categoryFilter !== "all" || dateRange !== "all" || sortBy !== "newest";

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedQuery("");
    setCategoryFilter("all");
    setDateRange("all");
    setSortBy("newest");
    setVisibleCount(INITIAL_VISIBLE);
  };

  const filteredItems = useMemo(() => {
    const now = new Date(nowMs || 0);
    const weekAgo = getLocalDayStart(now) - 6 * 86_400_000;
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const list = tabItems.filter((item) => {
      if (debouncedQuery && !item.title.toLowerCase().includes(debouncedQuery)) {
        return false;
      }
      if (categoryFilter !== "all" && item.categoryName !== categoryFilter) {
        return false;
      }
      if (dateRange !== "all" && nowMs > 0) {
        const ts = new Date(item.activityDate).getTime();
        if (dateRange === "week" && ts < weekAgo) return false;
        if (dateRange === "month" && ts < monthStart) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.activityDate).getTime() - new Date(b.activityDate).getTime();
      }
      if (sortBy === "highest") {
        return b.coins - a.coins || new Date(b.activityDate).getTime() - new Date(a.activityDate).getTime();
      }
      return new Date(b.activityDate).getTime() - new Date(a.activityDate).getTime();
    });

    return list;
  }, [tabItems, debouncedQuery, categoryFilter, dateRange, sortBy, nowMs]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredItems.length - visibleItems.length);

  const grouped = useMemo(() => {
    const map = new Map<GroupLabel, MyTaskRowItem[]>();
    for (const label of GROUP_ORDER) map.set(label, []);
    for (const item of visibleItems) {
      const label = nowMs > 0 ? getDateGroup(item.activityDate, nowMs) : "Earlier";
      map.get(label)?.push(item);
    }
    return GROUP_ORDER.map((label) => ({ label, rows: map.get(label) ?? [] })).filter(
      (g) => g.rows.length > 0
    );
  }, [visibleItems, nowMs]);

  const tabs: Array<{ key: MyTaskTabKey; label: string; count: number; highlightError?: boolean }> = [
    { key: "in_progress", label: "In progress", count: tabCounts.in_progress },
    { key: "in_review", label: "In review", count: tabCounts.in_review },
    { key: "completed", label: "Completed", count: tabCounts.completed },
    {
      key: "rejected",
      label: "Rejected",
      count: tabCounts.rejected,
      highlightError: tabCounts.rejected > 0,
    },
  ];

  const emptyCopy: Record<MyTaskTabKey, { title: string; description: string; icon: React.ReactNode }> = {
    in_progress: {
      title: "No tasks in progress",
      description: "Pick an open task to start earning coins.",
      icon: <PlayCircle className="h-8 w-8" />,
    },
    in_review: {
      title: "No proofs waiting for review",
      description: "When you submit proof for a task, you can track its review here.",
      icon: <FileClock className="h-8 w-8" />,
    },
    completed: {
      title: "No completed tasks yet",
      description: "Finish a task and get verified to see your completed tasks and coins here.",
      icon: <CheckCircle2 className="h-8 w-8" />,
    },
    rejected: {
      title: "No rejected tasks",
      description: "All your submitted work is in good shape.",
      icon: <XCircle className="h-8 w-8" />,
    },
  };

  if (initialError) {
    return (
      <div className="mx-auto max-w-[1216px] space-y-6">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            My tasks
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Track what needs action, what is waiting for review, and what you have earned.
          </p>
        </div>
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-8 w-8 text-error-text" aria-hidden="true" />
          <p className="text-[15px] font-semibold text-ink">Could not load your tasks</p>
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

  return (
    <div className="mx-auto max-w-[1216px] space-y-5">
      {/* Page Header + 3 compact summary figures */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            My tasks
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            See what needs action, what is waiting for review, and what you have earned.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-[12px] border border-border-subtle bg-surface px-3 py-2.5 sm:px-4">
            <p className="text-[11px] font-medium text-muted-text">Total earned</p>
            <p className="mt-0.5 flex items-center gap-1 text-[16px] font-bold tabular-nums text-ink sm:text-[18px]">
              <Coins className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
              {formatCoins(totalCoinsEarned)}
            </p>
          </div>
          <div className="rounded-[12px] border border-border-subtle bg-surface px-3 py-2.5 sm:px-4">
            <p className="text-[11px] font-medium text-muted-text">This month</p>
            <p className="mt-0.5 flex items-center gap-1 text-[16px] font-bold tabular-nums text-success-text sm:text-[18px]">
              +{formatCoins(earnedThisMonth)}
            </p>
          </div>
          <div className="rounded-[12px] border border-border-subtle bg-surface px-3 py-2.5 sm:px-4">
            <p className="text-[11px] font-medium text-muted-text">Pending review</p>
            <p className="mt-0.5 flex items-center gap-1 text-[16px] font-bold tabular-nums text-warning-text sm:text-[18px]">
              {formatCoins(pendingCoins)}
            </p>
          </div>
        </div>
      </div>

      {/* Sticky segmented tabs */}
      <div className="sticky top-[68px] z-20 -mx-4 border-b border-border-subtle bg-background/95 px-4 py-2.5 backdrop-blur-sm sm:mx-0 sm:rounded-[12px] sm:border sm:bg-surface/95 sm:px-3">
        <div
          role="tablist"
          aria-label="Task status tabs"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(tab.key)}
                className={cn(
                  "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[10px] px-3.5 text-[14px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean motion-reduce:transition-none sm:min-h-[38px]",
                  active
                    ? tab.highlightError
                      ? "bg-error-text font-semibold text-white"
                      : "bg-aegean font-semibold text-white"
                    : tab.highlightError
                      ? "border border-error-text/30 bg-error-tint font-semibold text-error-text hover:bg-error-text/10"
                      : "text-muted-text hover:bg-background hover:text-ink"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                    active
                      ? "bg-white/20 text-white"
                      : tab.highlightError
                        ? "bg-error-text text-white"
                        : "bg-background text-muted-text"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Toolbar: search, category, sort, date filter */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-[340px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-text"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by task title..."
            aria-label="Search my tasks by title"
            className="h-11 bg-surface pl-9 pr-9 sm:h-10"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-text hover:bg-background hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setVisibleCount(INITIAL_VISIBLE);
            }}
            aria-label="Filter by category"
            className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none focus:ring-2 focus:ring-aegean/20 sm:h-10"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={dateRange}
            onChange={(e) => {
              setDateRange(e.target.value as DateRangeKey);
              setVisibleCount(INITIAL_VISIBLE);
            }}
            aria-label="Filter by date range"
            className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none focus:ring-2 focus:ring-aegean/20 sm:h-10"
          >
            <option value="all">All time</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort tasks"
            className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none focus:ring-2 focus:ring-aegean/20 sm:h-10"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="highest">Highest reward</option>
          </select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="min-h-[40px] text-[13px] text-aegean hover:text-aegean-dark"
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {/* Rows container */}
      {tabItems.length === 0 ? (
        <EmptyState
          title={emptyCopy[activeTab].title}
          description={emptyCopy[activeTab].description}
          icon={emptyCopy[activeTab].icon}
          action={
            <Button asChild variant="primary" className="min-h-[44px]">
              <Link href="/tasks">Browse tasks</Link>
            </Button>
          }
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title="No matching tasks"
          description="No tasks match your current search or filters."
          icon={<Search className="h-8 w-8" />}
          action={
            <Button type="button" variant="secondary" className="min-h-[44px]" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden p-0">
          {grouped.map((group) => (
            <div key={group.label}>
              <div className="border-b border-border-subtle bg-background/70 px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
                {group.label}
              </div>
              <ul className="divide-y divide-border-subtle">
                {group.rows.map((item) => {
                  const daysLeft =
                    item.status === "in_progress" ? getDaysLeftLabel(item.endsAt, nowMs) : null;

                  const actionLabel =
                    item.status === "in_progress"
                      ? "Continue"
                      : item.status === "under_review"
                        ? "View proof"
                        : item.status === "rejected"
                          ? item.canResubmit
                            ? "Fix and resubmit"
                            : "View details"
                          : "View details";

                  return (
                    <li key={item.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedItem(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedItem(item);
                          }
                        }}
                        className="group flex min-h-[80px] cursor-pointer flex-col gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-background/80 focus:bg-background/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aegean motion-reduce:transition-none sm:flex-row sm:items-center sm:justify-between"
                      >
                        {/* Left: thumbnail/icon + middle content */}
                        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                          <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-[8px] border border-border-subtle bg-background">
                            {item.imagePath ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.imagePath}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-aegean">
                                <ListTodo className="h-5 w-5" aria-hidden="true" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-[15px] font-semibold text-ink group-hover:text-aegean">
                                {item.title}
                              </span>
                              {item.isTaskClosed && (
                                <Badge variant="neutral" className="text-[11px] font-medium">
                                  Task closed, reward kept
                                </Badge>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted-text">
                              <span className="font-medium text-ink/70">{item.categoryName}</span>

                              {item.status === "in_progress" && daysLeft && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={cn(
                                      "inline-flex items-center gap-1 font-medium",
                                      daysLeft.urgent ? "text-error-text" : "text-muted-text"
                                    )}
                                  >
                                    <Calendar className="h-3 w-3" aria-hidden="true" />
                                    {daysLeft.text}
                                  </span>
                                </>
                              )}

                              {item.status === "under_review" && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    Submitted {formatDate(item.submittedAt || item.activityDate)} ·
                                    Waiting for review
                                  </span>
                                </>
                              )}

                              {item.status === "completed" && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Completed {formatDate(item.activityDate)}</span>
                                </>
                              )}

                              {item.status === "rejected" && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    Reviewed {formatDate(item.reviewedAt || item.activityDate)}
                                  </span>
                                </>
                              )}
                            </div>

                            {item.status === "rejected" && (
                              <p className="line-clamp-2 rounded-[8px] border border-error-text/20 bg-error-tint px-2.5 py-1 text-[12px] text-error-text">
                                <span className="font-semibold">Reason:</span>{" "}
                                {item.rejectReason || "Proof did not meet requirements."}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Right: status badge, aligned coins column, action button */}
                        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                          <div className="flex items-center gap-3">
                            <SubmissionStatusBadge status={item.status} />

                            <div className="w-[88px] text-right">
                              <span
                                className={cn(
                                  "inline-flex items-center justify-end gap-1 text-[14px] font-bold tabular-nums",
                                  item.status === "completed"
                                    ? "text-success-text"
                                    : item.status === "under_review"
                                      ? "text-warning-text"
                                      : item.status === "rejected"
                                        ? "text-muted-text line-through"
                                        : "text-terracotta"
                                )}
                              >
                                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                                {item.status === "completed" ? "+" : ""}
                                {formatCoins(item.coins)}
                              </span>
                              {item.status === "under_review" && (
                                <p className="text-[10px] font-medium text-muted-text">Pending</p>
                              )}
                            </div>
                          </div>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                            className="shrink-0"
                          >
                            {item.status === "in_progress" && item.taskId ? (
                              <Button asChild variant="primary" size="sm" className="min-h-[44px] sm:min-h-[36px]">
                                <Link href={`/tasks/${item.taskId}`}>{actionLabel}</Link>
                              </Button>
                            ) : item.status === "rejected" && item.canResubmit && item.taskId ? (
                              <Button asChild variant="cta" size="sm" className="min-h-[44px] sm:min-h-[36px]">
                                <Link href={`/tasks/${item.taskId}`}>{actionLabel}</Link>
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setSelectedItem(item)}
                                className="min-h-[44px] sm:min-h-[36px]"
                              >
                                {actionLabel}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </Card>
      )}

      {/* Load more */}
      {remainingCount > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px]"
            onClick={() => setVisibleCount((c) => c + INITIAL_VISIBLE)}
          >
            Load more ({remainingCount} remaining)
          </Button>
        </div>
      )}

      {/* Details Panel: Side drawer on desktop, Bottom sheet on mobile */}
      <DialogPrimitive.Root
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px] transition-opacity duration-200 data-[state=closed]:opacity-0 data-[state=open]:opacity-100 motion-reduce:transition-none" />
          <DialogPrimitive.Content
            className={cn(
              "fixed z-50 flex flex-col overflow-hidden bg-surface shadow-xl focus:outline-none",
              // Mobile bottom sheet
              "inset-x-0 bottom-0 max-h-[88vh] rounded-t-[20px] border-t border-border-subtle",
              // Desktop side drawer
              "sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-full sm:max-w-[460px] sm:rounded-l-[16px] sm:rounded-tr-none sm:border-l sm:border-t-0"
            )}
          >
            {selectedItem && (
              <TaskDetailsDrawerBody item={selectedItem} onClose={() => setSelectedItem(null)} />
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}

function TaskDetailsDrawerBody({
  item,
  onClose,
}: {
  item: MyTaskRowItem;
  onClose: () => void;
}) {
  const proofImg = getProofImageSrc(item.proofPath);
  const proofLinks = extractUrls(item.proofText);

  const steps = [
    {
      label: "Started",
      done: Boolean(item.startedAt) || item.status === "completed",
      date: item.startedAt,
    },
    {
      label: "Submitted",
      done:
        Boolean(item.submittedAt) ||
        item.status === "under_review" ||
        item.status === "completed" ||
        item.status === "rejected",
      date: item.submittedAt,
    },
    {
      label: "Reviewed",
      done: Boolean(item.reviewedAt) || item.status === "completed" || item.status === "rejected",
      date: item.reviewedAt,
    },
    {
      label: "Coins added",
      done: item.status === "completed",
      date: item.coinsAddedAt || (item.status === "completed" ? item.reviewedAt || item.activityDate : null),
    },
  ];

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <SubmissionStatusBadge status={item.status} />
            <Badge variant="accent">
              <Coins aria-hidden="true" />
              {item.status === "completed" ? "+" : ""}
              {formatCoins(item.coins)} coins
            </Badge>
            {item.isTaskClosed && (
              <Badge variant="neutral" className="text-[11px]">
                Task closed, reward kept
              </Badge>
            )}
          </div>
          <DialogPrimitive.Title className="text-[18px] font-bold leading-snug text-ink">
            {item.title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-[12px] text-muted-text">
            {item.categoryName}
          </DialogPrimitive.Description>
        </div>
        <DialogPrimitive.Close
          onClick={onClose}
          aria-label="Close details"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-muted-text transition-colors hover:bg-background hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </DialogPrimitive.Close>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Timeline */}
        <section aria-label="Task progress timeline" className="space-y-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
            Timeline
          </h3>
          <ol className="grid grid-cols-4 gap-2">
            {steps.map((step, idx) => (
              <li key={step.label} className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                      step.done
                        ? item.status === "rejected" && step.label === "Reviewed"
                          ? "bg-error-text text-white"
                          : "bg-success-text text-white"
                        : "border border-border-subtle bg-background text-muted-text"
                    )}
                  >
                    {step.done ? (
                      item.status === "rejected" && step.label === "Reviewed" ? (
                        "!"
                      ) : (
                        "✓"
                      )
                    ) : (
                      idx + 1
                    )}
                  </span>
                  {idx < steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={cn("h-0.5 flex-1", step.done ? "bg-success-text/40" : "bg-border-subtle")}
                    />
                  )}
                </div>
                <p className="text-[11px] font-semibold text-ink">{step.label}</p>
                {step.date && (
                  <p className="text-[10px] leading-tight text-muted-text">
                    {formatDate(step.date)}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* Description */}
        {item.shortDescription && (
          <section className="space-y-1.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
              Task description
            </h3>
            <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink/90">
              {item.shortDescription}
            </p>
            {item.taskUrl && (
              <a
                href={item.taskUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-aegean hover:underline"
              >
                Open task link
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </section>
        )}

        {/* Reviewer note (only shown if present) */}
        {item.rejectReason && (
          <section className="space-y-1.5">
            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
              Reviewer note
            </h3>
            <p className="rounded-[10px] border border-error-text/20 bg-error-tint px-3.5 py-2.5 text-[14px] text-error-text">
              {item.rejectReason}
            </p>
          </section>
        )}

        {/* Submitted proof */}
        <section className="space-y-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
            Submitted proof
          </h3>

          {!item.proofText && !proofImg ? (
            <p className="rounded-[10px] border border-dashed border-border-subtle bg-background px-3.5 py-3 text-[13px] text-muted-text">
              {item.status === "in_progress"
                ? "No proof submitted yet. Continue the task to upload your proof."
                : "No proof details recorded for this archived reward."}
            </p>
          ) : (
            <div className="space-y-3 rounded-[10px] border border-border-subtle bg-background/60 p-3.5">
              {item.proofText && (
                <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed text-ink">
                  {item.proofText}
                </p>
              )}

              {proofLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {proofLinks.map((url) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1.5 rounded-[8px] border border-border-subtle bg-surface px-2.5 py-1.5 text-[12px] font-medium text-aegean hover:border-aegean"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{url}</span>
                    </a>
                  ))}
                </div>
              )}

              {proofImg ? (
                <a
                  href={proofImg}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block overflow-hidden rounded-[8px] border border-border-subtle bg-surface"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={proofImg}
                    alt="Submitted task proof"
                    className="max-h-[260px] w-full object-contain"
                  />
                </a>
              ) : (
                <p className="inline-flex items-center gap-1.5 text-[12px] text-muted-text">
                  <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                  No image uploaded
                </p>
              )}
            </div>
          )}
        </section>

        {/* Reward metadata */}
        <section className="flex items-center justify-between rounded-[10px] border border-border-subtle bg-background/60 px-3.5 py-3">
          <div className="flex items-center gap-2 text-[13px] text-muted-text">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{formatDateTime(item.activityDate)}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[15px] font-bold tabular-nums text-terracotta">
            <Coins className="h-4 w-4" aria-hidden="true" />
            {item.status === "completed" ? "+" : ""}
            {formatCoins(item.coins)} coins
          </span>
        </section>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-3.5">
        <Button type="button" variant="secondary" className="min-h-[44px]" onClick={onClose}>
          Close
        </Button>
        {item.taskId && (
          <Button asChild variant={item.status === "rejected" && item.canResubmit ? "cta" : "primary"} className="min-h-[44px]">
            <Link href={`/tasks/${item.taskId}`}>
              {item.status === "in_progress"
                ? "Continue task"
                : item.status === "rejected" && item.canResubmit
                  ? "Fix and resubmit"
                  : "Open task page"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
    </>
  );
}
