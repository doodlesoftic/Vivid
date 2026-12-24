"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Coins,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck,
  LayoutGrid,
  List,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteTaskAction,
  duplicateTaskAction,
  toggleTaskStatusAction,
} from "@/app/actions/admin";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { TaskStatusBadge } from "@/components/shared/status-badge";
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
import type { TaskStatus } from "@/lib/constants";
import type { TaskRecord } from "@/lib/types";
import { cn, formatCoins, formatDate } from "@/lib/utils";

export interface AdminTaskItem extends TaskRecord {
  completedCount: number;
  pendingCount: number;
  completedByNames: string[];
  submissionCount: number;
}

type StatusTab = "all" | TaskStatus;
type SortKey = "newest" | "reward" | "ending" | "slots";
type ViewMode = "table" | "cards";

const PAGE_SIZE = 20;

export function TasksManager({
  tasks,
  serverNowMs = 0,
  initialError = null,
}: {
  tasks: AdminTaskItem[];
  serverNowMs?: number;
  initialError?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [nowMs, setNowMs] = useState(serverNowMs);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // URL-synced filters
  const statusTab = (searchParams.get("status") as StatusTab) || "all";
  const urlQ = searchParams.get("q") ?? "";
  const categoryFilter = searchParams.get("category") || "all";
  const sortBy = (searchParams.get("sort") as SortKey) || "newest";
  const viewMode = (searchParams.get("view") as ViewMode) || "table";
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [searchInput, setSearchInput] = useState(urlQ);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [drawerTask, setDrawerTask] = useState<AdminTaskItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTaskItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const updateUrl = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (
          !v ||
          v === "all" ||
          (k === "sort" && v === "newest") ||
          (k === "view" && v === "table") ||
          (k === "page" && v === "1")
        ) {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== urlQ) {
        updateUrl({ q: searchInput.trim() || null, page: "1" });
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlQ, updateUrl]);

  useEffect(() => {
    if (!openMenuId) return;
    const onClick = () => setOpenMenuId(null);
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [openMenuId]);

  const categories = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.categoryName))).sort(),
    [tasks]
  );

  // Small header figures
  const stats = useMemo(() => {
    const weekOut = (nowMs || 0) + 7 * 86_400_000;
    const published = tasks.filter((t) => t.status === "published");
    return {
      published: published.length,
      drafts: tasks.filter((t) => t.status === "draft").length,
      endingSoon: published.filter((t) => {
        const e = new Date(t.endsAt).getTime();
        return e > (nowMs || 0) && e <= weekOut;
      }).length,
      slotsFilled: tasks.filter(
        (t) => t.maxCompletions > 0 && t.completedCount + t.pendingCount >= t.maxCompletions
      ).length,
    };
  }, [tasks, nowMs]);

  const tabCounts = useMemo(
    () => ({
      all: tasks.length,
      published: tasks.filter((t) => t.status === "published").length,
      draft: tasks.filter((t) => t.status === "draft").length,
      unpublished: tasks.filter((t) => t.status === "unpublished").length,
      archived: tasks.filter((t) => t.status === "archived").length,
    }),
    [tasks]
  );

  const filtered = useMemo(() => {
    const q = urlQ.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (statusTab !== "all" && t.status !== statusTab) return false;
      if (categoryFilter !== "all" && t.categoryName !== categoryFilter) return false;
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !t.shortDescription.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "reward") return b.coinReward - a.coinReward;
      if (sortBy === "ending") return new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime();
      if (sortBy === "slots") {
        const aPct = a.maxCompletions ? (a.completedCount + a.pendingCount) / a.maxCompletions : 0;
        const bPct = b.maxCompletions ? (b.completedCount + b.pendingCount) / b.maxCompletions : 0;
        return bPct - aPct;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [tasks, statusTab, categoryFilter, urlQ, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const visibleIds = visible.map((t) => t.id);
  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const isEndingSoon = (endsAt: string) => {
    if (!nowMs) return false;
    const diff = new Date(endsAt).getTime() - nowMs;
    return diff > 0 && diff <= 7 * 86_400_000;
  };

  const handleStatus = async (
    taskId: string,
    status: "published" | "unpublished" | "archived"
  ) => {
    setBusyId(taskId);
    const res = await toggleTaskStatusAction({ taskId, status });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not update status");
      return;
    }
    toast.success(`Task ${status}`);
    router.refresh();
  };

  const handleBulkStatus = async (status: "published" | "unpublished" | "archived") => {
    if (selectedIds.length === 0) return;
    setBusyId("bulk");
    let ok = 0;
    for (const id of selectedIds) {
      const res = await toggleTaskStatusAction({ taskId: id, status });
      if (res.success) ok += 1;
    }
    setBusyId(null);
    setSelectedIds([]);
    toast.success(`Updated ${ok} tasks to ${status}`);
    router.refresh();
  };

  const handleDuplicate = async (taskId: string) => {
    setBusyId(taskId);
    const res = await duplicateTaskAction(taskId);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not duplicate task");
      return;
    }
    toast.success("Task duplicated as draft");
    router.refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await deleteTaskAction(deleteTarget.id);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not delete task");
      return;
    }
    setDeleteTarget(null);
    if (drawerTask?.id === deleteTarget.id) setDrawerTask(null);
    toast.success("Task permanently deleted.");
    router.refresh();
  };

  const hasFilters = statusTab !== "all" || categoryFilter !== "all" || urlQ !== "";

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* 1. Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Tasks
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Find, track and manage tasks, slots and submissions.
          </p>
        </div>

        <Button asChild variant="cta" className="min-h-[44px] self-start md:self-auto">
          <Link href="/admin/tasks/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add task
          </Link>
        </Button>
      </div>

      {/* Small summary figures */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">Published</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-success-text">
            {stats.published}
          </p>
        </div>
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">Drafts</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-ink">{stats.drafts}</p>
        </div>
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">Ending soon</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-warning-text">
            {stats.endingSoon}
          </p>
        </div>
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">Slots filled</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-aegean">
            {stats.slotsFilled}
          </p>
        </div>
      </div>

      {initialError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[10px] border border-error-text/25 bg-error-tint px-4 py-3 text-[13px] text-error-text"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            {initialError}
          </span>
          <Button type="button" variant="secondary" size="sm" onClick={() => router.refresh()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}

      {/* Main Card: Tabs + Toolbar + Table/Cards */}
      <Card className="overflow-hidden p-0">
        <div className="space-y-3 border-b border-border-subtle p-4">
          {/* Status tabs */}
          <div
            role="tablist"
            aria-label="Filter tasks by status"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                { key: "all", label: "All", count: tabCounts.all },
                { key: "published", label: "Published", count: tabCounts.published },
                { key: "draft", label: "Draft", count: tabCounts.draft },
                { key: "unpublished", label: "Unpublished", count: tabCounts.unpublished },
                { key: "archived", label: "Archived", count: tabCounts.archived },
              ] as const
            ).map((t) => {
              const active = statusTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateUrl({ status: t.key, page: "1" })}
                  className={cn(
                    "inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-3 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                    active ? "bg-aegean font-semibold text-white" : "bg-background text-muted-text hover:text-ink"
                  )}
                >
                  <span>{t.label}</span>
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-surface text-muted-text"
                    )}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search + filters + view toggle */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-[340px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-text"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                className="h-10 pl-9 pr-9"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput("");
                    updateUrl({ q: null, page: "1" });
                  }}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-text hover:bg-background hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => updateUrl({ category: e.target.value, page: "1" })}
                aria-label="Filter by category"
                className="h-10 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink"
              >
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => updateUrl({ sort: e.target.value, page: "1" })}
                aria-label="Sort tasks"
                className="h-10 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink"
              >
                <option value="newest">Newest</option>
                <option value="reward">Highest reward</option>
                <option value="ending">Ending soon</option>
                <option value="slots">Slots filled</option>
              </select>

              <div className="inline-flex rounded-[9px] border border-border-subtle bg-background p-0.5">
                <button
                  type="button"
                  aria-label="Table view"
                  onClick={() => updateUrl({ view: "table" })}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-[7px]",
                    viewMode === "table" ? "bg-surface text-aegean shadow-xs" : "text-muted-text hover:text-ink"
                  )}
                >
                  <List className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Card view"
                  onClick={() => updateUrl({ view: "cards" })}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-[7px]",
                    viewMode === "cards" ? "bg-surface text-aegean shadow-xs" : "text-muted-text hover:text-ink"
                  )}
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk action bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-aegean-tint/50 px-4 py-2.5 text-[13px]">
            <span className="font-semibold text-ink">{selectedIds.length} selected</span>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busyId === "bulk"}
                onClick={() => void handleBulkStatus("published")}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busyId === "bulk"}
                onClick={() => void handleBulkStatus("unpublished")}
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                Unpublish
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busyId === "bulk"}
                onClick={() => void handleBulkStatus("archived")}
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Archive
              </Button>
            </div>
          </div>
        )}

        {/* Content */}
        {tasks.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No tasks yet"
              description="Create your first task so approved users can start earning coins."
              action={
                <Button asChild variant="cta">
                  <Link href="/admin/tasks/new">
                    <Plus aria-hidden="true" />
                    Add task
                  </Link>
                </Button>
              }
            />
          </div>
        ) : visible.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No tasks match your filters"
              description="Try clearing your search or status filter."
              action={
                hasFilters ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setSearchInput("");
                      updateUrl({ status: "all", category: "all", q: null, page: "1" });
                    }}
                  >
                    Clear filters
                  </Button>
                ) : null
              }
            />
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid gap-4 p-4 md:grid-cols-2">
            {visible.map((task) => {
              const isFull =
                task.maxCompletions > 0 && task.completedCount + task.pendingCount >= task.maxCompletions;
              const endingSoon = task.status === "published" && isEndingSoon(task.endsAt);
              return (
                <Card
                  key={task.id}
                  onClick={() => setDrawerTask(task)}
                  className="flex cursor-pointer flex-col justify-between p-4 transition-colors hover:border-aegean"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral">{task.categoryName}</Badge>
                        <TaskStatusBadge status={task.status} />
                        {isFull && <Badge variant="error">Full</Badge>}
                        {endingSoon && <Badge variant="accent">Ending soon</Badge>}
                      </div>
                      <Badge variant="accent">
                        <Coins aria-hidden="true" />
                        {formatCoins(task.coinReward)}
                      </Badge>
                    </div>
                    <h2 className="text-[16px] font-bold text-ink">{task.title}</h2>
                    <div className="space-y-1 text-[12px] text-muted-text">
                      <div className="flex justify-between">
                        <span>
                          {task.completedCount} approved · {task.pendingCount} pending
                        </span>
                        <span className="font-semibold text-ink">
                          {task.completedCount + task.pendingCount}/{task.maxCompletions}
                        </span>
                      </div>
                      <SlotProgressBar
                        approved={task.completedCount}
                        pending={task.pendingCount}
                        max={task.maxCompletions}
                      />
                    </div>
                  </div>
                  <div
                    className="mt-4 flex items-center justify-between gap-2 border-t border-border-subtle pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-[12px] text-muted-text">Ends {formatDate(task.endsAt)}</span>
                    <div className="flex items-center gap-1.5">
                      <Button asChild size="sm" variant="primary">
                        <Link href={`/admin/tasks/${task.id}/edit`}>Edit</Link>
                      </Button>
                      <TaskRowMenu
                        task={task}
                        open={openMenuId === task.id}
                        onToggle={() => setOpenMenuId(openMenuId === task.id ? null : task.id)}
                        onClose={() => setOpenMenuId(null)}
                        onStatus={handleStatus}
                        onDuplicate={handleDuplicate}
                        onDelete={setDeleteTarget}
                      />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-border-subtle bg-background/80 text-[12px] text-muted-text">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all visible tasks"
                        checked={allSelected}
                        onChange={() =>
                          setSelectedIds(
                            allSelected
                              ? selectedIds.filter((id) => !visibleIds.includes(id))
                              : Array.from(new Set([...selectedIds, ...visibleIds]))
                          )
                        }
                        className="h-4 w-4 rounded accent-aegean"
                      />
                    </th>
                    <th className="px-3 py-3 font-medium">Task</th>
                    <th className="px-3 py-3 font-medium">Category</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 text-right font-medium">Reward</th>
                    <th className="w-[180px] px-3 py-3 font-medium">Slots</th>
                    <th className="px-3 py-3 text-right font-medium">Pending</th>
                    <th className="px-3 py-3 font-medium">End date</th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {visible.map((task) => {
                    const isFull =
                      task.maxCompletions > 0 &&
                      task.completedCount + task.pendingCount >= task.maxCompletions;
                    const endingSoon = task.status === "published" && isEndingSoon(task.endsAt);
                    const isChecked = selectedIds.includes(task.id);
                    return (
                      <tr
                        key={task.id}
                        onClick={() => setDrawerTask(task)}
                        className="cursor-pointer transition-colors hover:bg-background/70"
                      >
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${task.title}`}
                            checked={isChecked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                isChecked ? prev.filter((id) => id !== task.id) : [...prev, task.id]
                              )
                            }
                            className="h-4 w-4 rounded accent-aegean"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={task.imagePath}
                              alt=""
                              className="h-10 w-14 shrink-0 rounded-[6px] border border-border-subtle object-cover"
                            />
                            <div className="min-w-0">
                              <p className="max-w-[260px] truncate font-semibold text-ink">
                                {task.title}
                              </p>
                              {isFull && (
                                <span className="text-[11px] font-semibold text-error-text">
                                  Full
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-muted-text">{task.categoryName}</td>
                        <td className="px-3 py-3">
                          <TaskStatusBadge status={task.status} />
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-terracotta">
                          {formatCoins(task.coinReward)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="space-y-1">
                            <SlotProgressBar
                              approved={task.completedCount}
                              pending={task.pendingCount}
                              max={task.maxCompletions}
                            />
                            <p className="text-[11px] tabular-nums text-muted-text">
                              {task.completedCount} done · {task.pendingCount} pending /{" "}
                              {task.maxCompletions}
                            </p>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          {task.pendingCount > 0 ? (
                            <span className="font-semibold text-warning-text">
                              {task.pendingCount}
                            </span>
                          ) : (
                            <span className="text-muted-text">0</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span
                            className={cn(
                              "text-[13px]",
                              endingSoon ? "font-semibold text-warning-text" : "text-muted-text"
                            )}
                          >
                            {formatDate(task.endsAt)}
                          </span>
                        </td>
                        <td
                          className="relative px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <Button asChild size="sm" variant="secondary">
                              <Link href={`/admin/tasks/${task.id}/edit`}>
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </Link>
                            </Button>
                            <TaskRowMenu
                              task={task}
                              open={openMenuId === task.id}
                              onToggle={() => setOpenMenuId(openMenuId === task.id ? null : task.id)}
                              onClose={() => setOpenMenuId(null)}
                              onStatus={handleStatus}
                              onDuplicate={handleDuplicate}
                              onDelete={setDeleteTarget}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-border-subtle md:hidden">
              {visible.map((task) => (
                <div
                  key={task.id}
                  onClick={() => setDrawerTask(task)}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-[14px] font-semibold text-ink">{task.title}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <TaskStatusBadge status={task.status} />
                      <span className="font-bold text-terracotta">
                        {formatCoins(task.coinReward)} coins
                      </span>
                      <span className="text-muted-text">
                        {task.completedCount}/{task.maxCompletions}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button asChild size="sm" variant="secondary" className="min-h-[40px]">
                      <Link href={`/admin/tasks/${task.id}/edit`}>Edit</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-4 py-3 text-[12px] text-muted-text">
            <span>
              Showing {visible.length} of {filtered.length} tasks
            </span>
            {totalPages > 1 && (
              <Pagination
                page={safePage}
                totalPages={totalPages}
                onPageChange={(p) => updateUrl({ page: String(p) })}
              />
            )}
          </div>
        )}
      </Card>

      {/* Task Details Drawer */}
      <DialogPrimitive.Root open={Boolean(drawerTask)} onOpenChange={(o) => !o && setDrawerTask(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[440px] flex-col border-l border-border-subtle bg-surface shadow-xl focus:outline-none">
            {drawerTask && (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <TaskStatusBadge status={drawerTask.status} />
                      <Badge variant="neutral">{drawerTask.categoryName}</Badge>
                    </div>
                    <DialogPrimitive.Title className="text-[18px] font-bold text-ink">
                      {drawerTask.title}
                    </DialogPrimitive.Title>
                  </div>
                  <DialogPrimitive.Close
                    aria-label="Close drawer"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </DialogPrimitive.Close>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-[13px]">
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-[10px] border border-border-subtle bg-background">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={drawerTask.imagePath}
                      alt={drawerTask.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="leading-relaxed text-ink/90">{drawerTask.shortDescription}</p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-[10px] border border-border-subtle bg-background p-3">
                      <p className="text-[11px] text-muted-text">Reward</p>
                      <p className="text-[16px] font-bold text-terracotta">
                        {formatCoins(drawerTask.coinReward)} coins
                      </p>
                    </div>
                    <div className="rounded-[10px] border border-border-subtle bg-background p-3">
                      <p className="text-[11px] text-muted-text">Slots used</p>
                      <p className="text-[16px] font-bold text-ink">
                        {drawerTask.completedCount + drawerTask.pendingCount}/{drawerTask.maxCompletions}
                      </p>
                    </div>
                  </div>
                  {drawerTask.completedByNames.length > 0 && (
                    <div className="flex items-center gap-1.5 rounded-[8px] border border-success/25 bg-success-tint px-3 py-2 text-[12px] text-success-text">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Completed by {drawerTask.completedByNames.join(", ")}</span>
                    </div>
                  )}
                  {drawerTask.taskUrl && (
                    <a
                      href={drawerTask.taskUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-aegean hover:underline"
                    >
                      Open task link
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-3.5">
                  <Button asChild variant="secondary">
                    <Link href="/admin/completions">View submissions</Link>
                  </Button>
                  <Button asChild variant="primary">
                    <Link href={`/admin/tasks/${drawerTask.id}/edit`}>Edit task</Link>
                  </Button>
                </div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Safe Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-error-text">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Delete task permanently?
            </DialogTitle>
            <DialogDescription>
              Deleting &ldquo;{deleteTarget?.title}&rdquo; removes it from the database. Consider
              archiving instead to keep submission history safe.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && (
            <div className="rounded-[10px] border border-error-text/20 bg-error-tint px-3.5 py-2.5 text-[13px] text-error-text">
              <p>
                Pending proofs affected: <strong>{deleteTarget.pendingCount}</strong>
              </p>
              <p>
                Potential coins affected:{" "}
                <strong>
                  {formatCoins(deleteTarget.pendingCount * deleteTarget.coinReward)} coins
                </strong>
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            {deleteTarget && deleteTarget.status !== "archived" && (
              <Button
                variant="secondary"
                onClick={() => {
                  const id = deleteTarget.id;
                  setDeleteTarget(null);
                  void handleStatus(id, "archived");
                }}
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
                Archive instead
              </Button>
            )}
            <Button
              variant="destructive"
              isLoading={!!busyId}
              onClick={() => void handleConfirmDelete()}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SlotProgressBar({
  approved,
  pending,
  max,
}: {
  approved: number;
  pending: number;
  max: number;
}) {
  const denom = Math.max(1, max);
  const approvedPct = Math.min(100, (approved / denom) * 100);
  const pendingPct = Math.min(100 - approvedPct, (pending / denom) * 100);
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-border-subtle/70">
      {approvedPct > 0 && (
        <div
          className="h-full bg-success-text"
          style={{ width: `${approvedPct}%` }}
          title={`${approved} approved`}
        />
      )}
      {pendingPct > 0 && (
        <div
          className="h-full bg-warning-text"
          style={{ width: `${pendingPct}%` }}
          title={`${pending} pending`}
        />
      )}
    </div>
  );
}

function TaskRowMenu({
  task,
  open,
  onToggle,
  onClose,
  onStatus,
  onDuplicate,
  onDelete,
}: {
  task: AdminTaskItem;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onStatus: (id: string, status: "published" | "unpublished" | "archived") => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onDelete: (t: AdminTaskItem) => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`More actions for ${task.title}`}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className="flex h-8 w-8 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-9 z-30 w-48 rounded-[10px] border border-border-subtle bg-surface p-1 text-left shadow-lg"
        >
          <Link
            href="/admin/completions"
            onClick={onClose}
            className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
          >
            <FileCheck className="h-3.5 w-3.5" aria-hidden="true" />
            View submissions
          </Link>
          {task.status === "published" ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                void onStatus(task.id, "unpublished");
              }}
              className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              Unpublish
            </button>
          ) : (
            task.status !== "archived" && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  void onStatus(task.id, "published");
                }}
                className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              void onDuplicate(task.id);
            }}
            className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Duplicate
          </button>
          {task.status !== "archived" && (
            <button
              type="button"
              onClick={() => {
                onClose();
                void onStatus(task.id, "archived");
              }}
              className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </button>
          )}
          <div className="my-1 border-t border-border-subtle" />
          <button
            type="button"
            onClick={() => {
              onClose();
              onDelete(task);
            }}
            className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] font-medium text-error-text hover:bg-error-tint"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
