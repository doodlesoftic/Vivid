"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  Clock,
  Coins,
  ExternalLink,
  ListTodo,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { startTaskAction } from "@/app/actions/tasks";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SubmissionStatus, TaskDifficulty } from "@/lib/constants";
import { cn, formatCoins, formatDate } from "@/lib/utils";

export interface UserTaskCardItem {
  id: string;
  title: string;
  imagePath: string;
  shortDescription: string;
  instructions: string[];
  categoryName: string;
  taskUrl: string;
  coinReward: number;
  endsAt: string;
  slotsLeft: number;
  maxCompletions: number;
  proofType: string;
  difficulty: TaskDifficulty | null;
  estMinutes: number | null;
  myStatus: SubmissionStatus | null;
  rejectReason: string | null;
}

type SortKey = "newest" | "highest" | "ending";
type StatusFilter = "available" | "in_progress" | "in_review" | "completed" | "all";

const INITIAL_VISIBLE = 12;

function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

function getDeadlineLabel(endsAt: string, nowMs: number): { text: string; urgent: boolean } {
  const diffMs = new Date(endsAt).getTime() - nowMs;
  if (diffMs <= 0) return { text: "Expired", urgent: true };
  const days = Math.ceil(diffMs / 86400000);
  if (days <= 7) {
    return {
      text: days === 1 ? "1 day left" : `${days} days left`,
      urgent: days <= 3,
    };
  }
  return { text: formatDate(endsAt), urgent: false };
}

function cardPriority(task: UserTaskCardItem, nowMs: number): number {
  const isExpired = new Date(task.endsAt).getTime() < nowMs;
  const isFull = task.slotsLeft <= 0 && !task.myStatus;
  if (task.myStatus === "in_progress") return 0;
  if (task.myStatus === "rejected") return 1;
  if (!task.myStatus && !isExpired && !isFull) return 2;
  if (task.myStatus === "under_review") return 3;
  if (task.myStatus === "completed") return 4;
  return 5;
}

export function TasksBrowser({
  tasks,
  categories,
  initialError = null,
  serverNowMs = 0,
}: {
  tasks: UserTaskCardItem[];
  categories: string[];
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

  const mounted = nowMs > 0;

  // URL-synced filters
  const urlQ = searchParams.get("q") ?? "";
  const urlCategory = searchParams.get("category") ?? "all";
  const urlSort = (searchParams.get("sort") as SortKey) || "newest";
  const urlStatus = (searchParams.get("status") as StatusFilter) || "all";

  const [searchInput, setSearchInput] = useState(urlQ);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Task preview drawer state
  const [previewTask, setPreviewTask] = useState<UserTaskCardItem | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  const updateParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v || v === "all" || (k === "sort" && v === "newest")) {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    setVisibleCount(INITIAL_VISIBLE);
  };

  // 300ms debounced search -> URL
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== urlQ) {
        updateParams({ q: searchInput.trim() || null });
      }
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // Live header summary (real open tasks & total coins available)
  const openTasks = useMemo(() => {
    return tasks.filter((t) => {
      const expired = mounted ? new Date(t.endsAt).getTime() < nowMs : false;
      return !t.myStatus && !expired && t.slotsLeft > 0;
    });
  }, [tasks, mounted, nowMs]);

  const totalOpenCoins = useMemo(
    () => openTasks.reduce((sum, t) => sum + t.coinReward, 0),
    [openTasks]
  );

  // Category counts
  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tasks) {
      map.set(t.categoryName, (map.get(t.categoryName) || 0) + 1);
    }
    return map;
  }, [tasks]);

  // Filtering + Actionable-first sorting
  const filtered = useMemo(() => {
    const q = urlQ.trim().toLowerCase();
    const list = tasks.filter((t) => {
      const matchesCat = urlCategory === "all" || t.categoryName === urlCategory;
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q);
      const isExpired = mounted ? new Date(t.endsAt).getTime() < nowMs : false;
      const isFull = t.slotsLeft <= 0 && !t.myStatus;

      const matchesStatus =
        urlStatus === "all"
          ? true
          : urlStatus === "available"
            ? !t.myStatus && !isExpired && !isFull
            : urlStatus === "in_progress"
              ? t.myStatus === "in_progress"
              : urlStatus === "in_review"
                ? t.myStatus === "under_review"
                : t.myStatus === "completed";

      return matchesCat && matchesSearch && matchesStatus;
    });

    return [...list].sort((a, b) => {
      const pDiff = cardPriority(a, nowMs) - cardPriority(b, nowMs);
      if (pDiff !== 0) return pDiff;
      if (urlSort === "highest") return b.coinReward - a.coinReward;
      if (urlSort === "ending") {
        return new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime();
      }
      return 0;
    });
  }, [tasks, urlQ, urlCategory, urlStatus, urlSort, mounted, nowMs]);

  const visibleTasks = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;
  const hasActiveFilters =
    urlQ !== "" || urlCategory !== "all" || urlStatus !== "all" || urlSort !== "newest";

  const clearFilters = () => {
    setSearchInput("");
    router.replace(pathname, { scroll: false });
    setVisibleCount(INITIAL_VISIBLE);
  };

  const handleStartFromDrawer = async (task: UserTaskCardItem) => {
    if (startingId) return;
    setStartingId(task.id);
    const res = await startTaskAction(task.id);
    setStartingId(null);
    if (!res.success) {
      toast.error(res.error || "Could not start task.");
      return;
    }
    toast.success("Task started! Submit your proof when ready.");
    setPreviewTask(null);
    router.push(`/tasks/${task.id}`);
    router.refresh();
  };

  if (initialError) {
    return (
      <Card
        role="alert"
        className="flex flex-col items-start justify-between gap-4 border-error-text/25 bg-error-tint p-6 sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error-text" aria-hidden="true" />
          <div>
            <h1 className="text-[18px] font-bold text-ink">Could not load tasks</h1>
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

  return (
    <div className="space-y-4">
      {/* 1. Compact Page Header with live summary */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Tasks
          </h1>
          <p className="mt-0.5 text-[14px] text-muted-text">
            Pick an open task, submit your proof, and earn coins.
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center gap-3 rounded-[10px] border border-border-subtle bg-surface px-4 py-2 text-[13px]">
          <span className="text-muted-text">
            <strong className="text-ink tabular-nums">{openTasks.length}</strong> open{" "}
            {pluralize(openTasks.length, "task")}
          </span>
          <span className="h-4 w-px bg-border-subtle" aria-hidden="true" />
          <span className="inline-flex items-center gap-1 font-semibold text-scarlet tabular-nums">
            <Coins className="h-4 w-4" aria-hidden="true" />
            {formatCoins(totalOpenCoins)} coins available
          </span>
        </div>
      </div>

      {/* 2. Compact Sticky Search & Filter Toolbar */}
      <div className="sticky top-[68px] z-20 -mx-4 border-b border-border-subtle bg-background/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-text"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search tasks by title or description..."
                className="h-11 rounded-[10px] bg-surface pl-10 pr-9"
                aria-label="Search tasks"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    updateParams({ q: null });
                  }}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[6px] text-muted-text hover:bg-background hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Desktop Status & Sort selects */}
            <select
              value={urlStatus}
              onChange={(e) => updateParams({ status: e.target.value })}
              aria-label="Filter by status"
              className="hidden h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean md:block"
            >
              <option value="all">All statuses</option>
              <option value="available">Available</option>
              <option value="in_progress">In progress</option>
              <option value="in_review">In review</option>
              <option value="completed">Completed</option>
            </select>

            <select
              value={urlSort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              aria-label="Sort tasks"
              className="hidden h-11 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean md:block"
            >
              <option value="newest">Newest</option>
              <option value="highest">Highest reward</option>
              <option value="ending">Ending soon</option>
            </select>

            {/* Mobile filter sheet trigger */}
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMobileFilterOpen(true)}
              className="h-11 shrink-0 md:hidden"
              aria-label="Open sort and status filters"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filter
            </Button>
          </div>

          {/* Swipeable Category Chips + Result count */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => updateParams({ category: "all" })}
                className={cn(
                  "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                  urlCategory === "all"
                    ? "bg-aegean text-white font-semibold"
                    : "border border-border-subtle bg-surface text-muted-text hover:text-ink"
                )}
              >
                All
                <span className="tabular-nums opacity-80">{tasks.length}</span>
              </button>
              {categories.map((cat) => {
                const active = urlCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => updateParams({ category: cat })}
                    className={cn(
                      "inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                      active
                        ? "bg-aegean text-white font-semibold"
                        : "border border-border-subtle bg-surface text-muted-text hover:text-ink"
                    )}
                  >
                    {cat}
                    <span className="tabular-nums opacity-80">
                      {categoryCounts.get(cat) || 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[12px] text-muted-text">
              <span className="tabular-nums">
                {filtered.length} {pluralize(filtered.length, "result")}
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="font-semibold text-aegean hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {tasks.length === 0 ? (
        <Card className="flex flex-col items-center justify-center border-dashed py-14 text-center">
          <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-aegean-tint text-aegean">
            <ListTodo className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-[16px] font-semibold text-ink">New tasks will appear here</h2>
          <p className="mt-1 text-[14px] text-muted-text">
            Check back soon for new ways to earn coins.
          </p>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="flex flex-col items-center justify-center border-dashed py-14 text-center">
          <h2 className="text-[16px] font-semibold text-ink">No tasks match your filters</h2>
          <p className="mt-1 text-[14px] text-muted-text">
            Try clearing your search or switching category/status.
          </p>
          <Button type="button" variant="secondary" onClick={clearFilters} className="mt-4 min-h-[44px]">
            Clear filters
          </Button>
        </Card>
      ) : (
        <>
          {/* 3. Responsive Grid: 4 xl, 3 lg, 2 sm, 1 mobile */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleTasks.map((task) => {
              const isExpired = mounted ? new Date(task.endsAt).getTime() < nowMs : false;
              const isFull = task.slotsLeft <= 0 && !task.myStatus;
              const isDisabled = !task.myStatus && (isExpired || isFull);
              const deadline = mounted
                ? getDeadlineLabel(task.endsAt, nowMs)
                : { text: formatDate(task.endsAt), urgent: false };

              const ctaLabel =
                task.myStatus === "in_progress"
                  ? "Continue"
                  : task.myStatus === "under_review"
                    ? "View status"
                    : task.myStatus === "completed"
                      ? `View proof (+${formatCoins(task.coinReward)})`
                      : task.myStatus === "rejected"
                        ? "Fix and resubmit"
                        : isExpired
                          ? "Expired"
                          : isFull
                            ? "Task completed"
                            : "Start task";

              return (
                <Card
                  key={task.id}
                  onClick={() => setPreviewTask(task)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPreviewTask(task);
                    }
                  }}
                  className="group flex h-full cursor-pointer flex-col overflow-hidden p-0 transition-all duration-150 hover:-translate-y-0.5 hover:border-aegean hover:shadow-lifted focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                >
                  {/* Fixed 16:10 image with blurred full-bleed copy behind crisp full poster */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border-subtle bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={task.imagePath}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-md"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={task.imagePath}
                      alt={task.title}
                      className="relative z-10 h-full w-full object-contain"
                    />
                    <div className="absolute top-2.5 right-2.5 z-20">
                      <span className="inline-flex items-center gap-1 rounded-full bg-scarlet px-2.5 py-1 text-[13px] font-bold text-white shadow-sm tabular-nums">
                        <Coins className="h-3.5 w-3.5" aria-hidden="true" />+
                        {formatCoins(task.coinReward)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral" className="text-[11px]">
                        {task.categoryName}
                      </Badge>
                      <span
                        className={cn(
                          "text-[12px] font-medium tabular-nums",
                          task.slotsLeft === 1
                            ? "rounded-full bg-attention-bg px-2 py-0.5 font-semibold text-attention-text"
                            : "text-muted-text"
                        )}
                      >
                        {task.slotsLeft === 1
                          ? "1 slot left"
                          : `${task.slotsLeft} slots left`}
                      </span>
                    </div>

                    <h2 className="mt-2.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink group-hover:text-aegean">
                      {task.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-[1.45] text-muted-text">
                      {task.shortDescription}
                    </p>

                    <div className="mt-auto pt-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted-text">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1",
                            deadline.urgent && "font-semibold text-attention-text"
                          )}
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {deadline.text}
                        </span>
                        {(task.estMinutes || task.difficulty) && (
                          <span className="capitalize">
                            {task.estMinutes ? `${task.estMinutes}m` : ""}
                            {task.estMinutes && task.difficulty ? " · " : ""}
                            {task.difficulty || ""}
                          </span>
                        )}
                      </div>

                      {task.myStatus && (
                        <div>
                          <SubmissionStatusBadge status={task.myStatus} />
                        </div>
                      )}

                      {task.myStatus === "rejected" && task.rejectReason && (
                        <p className="line-clamp-2 rounded-[8px] border border-error-text/20 bg-error-tint px-2.5 py-1.5 text-[12px] text-error-text">
                          {task.rejectReason}
                        </p>
                      )}

                      <div onClick={(e) => e.stopPropagation()}>
                        {isDisabled ? (
                          <div>
                            <Button
                              type="button"
                              disabled
                              variant="secondary"
                              className="min-h-[44px] w-full"
                            >
                              {ctaLabel}
                            </Button>
                            <p className="mt-1 text-center text-[11px] text-muted-text">
                              {isExpired
                                ? "This task deadline has passed."
                                : "All slots are filled. Please wait for another task."}
                            </p>
                          </div>
                        ) : (
                          <Button
                            asChild
                            variant={
                              task.myStatus === "under_review" || task.myStatus === "completed"
                                ? "secondary"
                                : "cta"
                            }
                            className="min-h-[44px] w-full"
                          >
                            <Link href={`/tasks/${task.id}`}>{ctaLabel}</Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setVisibleCount((c) => c + INITIAL_VISIBLE)}
                className="min-h-[44px] px-6"
              >
                Load more ({filtered.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </>
      )}

      {/* 5. Task Preview Side Drawer (Desktop) / Bottom Sheet (Mobile) */}
      <DialogPrimitive.Root
        open={Boolean(previewTask)}
        onOpenChange={(open) => !open && setPreviewTask(null)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-[20px] bg-surface text-ink shadow-lifted focus:outline-none md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-full md:max-w-[460px] md:rounded-t-none">
            {previewTask && (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral" className="text-[11px]">
                        {previewTask.categoryName}
                      </Badge>
                      <span className="inline-flex items-center gap-1 rounded-full bg-scarlet px-2.5 py-0.5 text-[12px] font-bold text-white tabular-nums">
                        <Coins className="h-3.5 w-3.5" aria-hidden="true" />+
                        {formatCoins(previewTask.coinReward)} coins
                      </span>
                    </div>
                    <DialogPrimitive.Title className="mt-2 text-[18px] font-bold leading-snug text-ink">
                      {previewTask.title}
                    </DialogPrimitive.Title>
                  </div>
                  <DialogPrimitive.Close
                    aria-label="Close preview"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </DialogPrimitive.Close>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto p-5">
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[12px] border border-border-subtle bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewTask.imagePath}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-md"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewTask.imagePath}
                      alt={previewTask.title}
                      className="relative z-10 h-full w-full object-contain"
                    />
                  </div>

                  <p className="text-[14px] leading-relaxed text-ink">
                    {previewTask.shortDescription}
                  </p>

                  <div className="grid grid-cols-3 gap-2 rounded-[12px] border border-border-subtle bg-background p-3 text-center text-[12px]">
                    <div>
                      <p className="text-muted-text">Proof</p>
                      <p className="mt-0.5 font-semibold capitalize text-ink">
                        {previewTask.proofType}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-text">Slots left</p>
                      <p className="mt-0.5 font-semibold text-ink tabular-nums">
                        {previewTask.slotsLeft}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-text">Deadline</p>
                      <p className="mt-0.5 font-semibold text-ink">
                        {formatDate(previewTask.endsAt)}
                      </p>
                    </div>
                  </div>

                  {previewTask.instructions.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[13px] font-semibold text-muted-text">
                        Steps to complete
                      </h3>
                      <ol className="list-decimal space-y-1.5 pl-5 text-[14px] text-ink">
                        {previewTask.instructions.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {previewTask.taskUrl && (
                    <a
                      href={previewTask.taskUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-aegean hover:underline"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      Open task link
                    </a>
                  )}

                  {previewTask.myStatus === "rejected" && previewTask.rejectReason && (
                    <div className="flex items-start gap-2 rounded-[10px] border border-error-text/25 bg-error-tint p-3 text-[13px] text-error-text">
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{previewTask.rejectReason}</span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2.5 border-t border-border-subtle bg-background p-4">
                  <Button asChild variant="secondary" className="min-h-[44px] flex-1">
                    <Link href={`/tasks/${previewTask.id}`}>Full details</Link>
                  </Button>
                  {!previewTask.myStatus &&
                  previewTask.slotsLeft > 0 &&
                  new Date(previewTask.endsAt).getTime() >= nowMs ? (
                    <Button
                      type="button"
                      variant="cta"
                      isLoading={startingId === previewTask.id}
                      disabled={startingId === previewTask.id}
                      onClick={() => void handleStartFromDrawer(previewTask)}
                      className="min-h-[44px] flex-1"
                    >
                      Start task
                    </Button>
                  ) : (
                    <Button asChild variant="cta" className="min-h-[44px] flex-1">
                      <Link href={`/tasks/${previewTask.id}`}>
                        {previewTask.myStatus === "in_progress"
                          ? "Continue"
                          : previewTask.myStatus === "rejected"
                            ? "Fix & resubmit"
                            : "View task"}
                      </Link>
                    </Button>
                  )}
                </div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Mobile Filter Bottom Sheet */}
      <DialogPrimitive.Root open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40 md:hidden" />
          <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 space-y-4 rounded-t-[20px] bg-surface p-5 shadow-lifted focus:outline-none md:hidden">
            <div className="flex items-center justify-between">
              <DialogPrimitive.Title className="text-[17px] font-bold text-ink">
                Filter &amp; sort
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label="Close filters"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-muted-text hover:bg-background"
              >
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="m-status" className="text-[13px] font-medium text-muted-text">
                Status
              </label>
              <select
                id="m-status"
                value={urlStatus}
                onChange={(e) => updateParams({ status: e.target.value })}
                className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[14px] text-ink"
              >
                <option value="all">All statuses</option>
                <option value="available">Available</option>
                <option value="in_progress">In progress</option>
                <option value="in_review">In review</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="m-sort" className="text-[13px] font-medium text-muted-text">
                Sort by
              </label>
              <select
                id="m-sort"
                value={urlSort}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="h-11 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[14px] text-ink"
              >
                <option value="newest">Newest</option>
                <option value="highest">Highest reward</option>
                <option value="ending">Ending soon</option>
              </select>
            </div>

            <div className="flex gap-2.5 pt-2">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    clearFilters();
                    setMobileFilterOpen(false);
                  }}
                  className="min-h-[44px] flex-1"
                >
                  Clear filters
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                onClick={() => setMobileFilterOpen(false)}
                className="min-h-[44px] flex-1"
              >
                Show {filtered.length} {pluralize(filtered.length, "task")}
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
