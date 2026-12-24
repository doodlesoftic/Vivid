"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  FileImage,
  RefreshCw,
  Search,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";
import { toast } from "sonner";
import { approveSubmissionAction, rejectSubmissionAction } from "@/app/actions/admin";
import { EmptyState } from "@/components/shared/empty-state";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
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
import { Textarea } from "@/components/ui/textarea";
import type { ProofType, SubmissionStatus } from "@/lib/constants";
import { cn, formatCoins, formatDate, formatDateTime } from "@/lib/utils";

export interface ReviewQueueItem {
  id: string;
  taskId: string;
  userId: string;
  taskTitle: string;
  taskInstructions: string[];
  proofType: ProofType;
  coinReward: number;
  userName: string;
  userEmail: string;
  userApprovedCount: number;
  userRejectedCount: number;
  status: SubmissionStatus;
  proofPath: string | null;
  proofText: string | null;
  rejectReason: string | null;
  isDuplicateText: boolean;
  isDuplicateImage: boolean;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedByName: string | null;
}

type TabKey = "under_review" | "completed" | "rejected" | "all";
type DateFilter = "all" | "today" | "week" | "month";

const REJECT_PRESETS = [
  "Screenshot missing",
  "Proof unclear",
  "Steps incomplete",
  "Duplicate submission",
];

function formatWaiting(iso: string | null, nowMs: number): string {
  if (!iso || !nowMs) return "—";
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function getProofSrc(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("/")) return path;
  return `/api/proofs/${encodeURIComponent(path)}`;
}

function extractUrls(text: string | null): string[] {
  if (!text) return [];
  return Array.from(new Set(text.match(/https?:\/\/[^\s)>,]+/g) ?? []));
}

function getChecklist(item: ReviewQueueItem) {
  const hasText = Boolean((item.proofText || "").trim());
  const hasImage = Boolean((item.proofPath || "").trim());
  const needText = item.proofType === "text" || item.proofType === "both";
  const needImage = item.proofType === "screenshot" || item.proofType === "both";
  const missing: string[] = [];
  if (needText && !hasText) missing.push("Text answer missing");
  if (needImage && !hasImage) missing.push("Screenshot image missing");
  return { hasText, hasImage, needText, needImage, missing };
}

export function CompletionsManager({
  items,
  serverNowMs = 0,
  initialError = null,
}: {
  items: ReviewQueueItem[];
  serverNowMs?: number;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [nowMs, setNowMs] = useState(serverNowMs);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const [tab, setTab] = useState<TabKey>("under_review");
  const [search, setSearch] = useState("");
  const [taskFilter, setTaskFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [expandedProofId, setExpandedProofId] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [confirmMissingOpen, setConfirmMissingOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const pendingItems = useMemo(
    () =>
      items
        .filter((i) => i.status === "under_review")
        .sort(
          (a, b) =>
            new Date(a.submittedAt || 0).getTime() - new Date(b.submittedAt || 0).getTime()
        ),
    [items]
  );

  const pendingCoins = useMemo(
    () => pendingItems.reduce((sum, i) => sum + i.coinReward, 0),
    [pendingItems]
  );

  const taskOptions = useMemo(
    () => Array.from(new Set(items.map((i) => i.taskTitle))).sort(),
    [items]
  );

  const counts = useMemo(
    () => ({
      under_review: items.filter((i) => i.status === "under_review").length,
      completed: items.filter((i) => i.status === "completed").length,
      rejected: items.filter((i) => i.status === "rejected").length,
      all: items.length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minMs =
      dateFilter === "all" || !nowMs
        ? 0
        : dateFilter === "today"
          ? new Date(new Date(nowMs).getFullYear(), new Date(nowMs).getMonth(), new Date(nowMs).getDate()).getTime()
          : dateFilter === "week"
            ? nowMs - 7 * 86_400_000
            : nowMs - 30 * 86_400_000;

    return items
      .filter((i) => {
        if (tab !== "all" && i.status !== tab) return false;
        if (taskFilter !== "all" && i.taskTitle !== taskFilter) return false;
        if (
          q &&
          !i.userName.toLowerCase().includes(q) &&
          !i.userEmail.toLowerCase().includes(q) &&
          !i.taskTitle.toLowerCase().includes(q)
        ) {
          return false;
        }
        if (minMs) {
          const ts = new Date(i.submittedAt || i.reviewedAt || 0).getTime();
          if (ts < minMs) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(a.submittedAt || 0).getTime() - new Date(b.submittedAt || 0).getTime()
      );
  }, [items, tab, taskFilter, search, dateFilter, nowMs]);

  const activeItem = useMemo(() => {
    if (selectedId) {
      const found = filtered.find((i) => i.id === selectedId);
      if (found) return found;
    }
    return filtered[0] ?? null;
  }, [filtered, selectedId]);

  const advanceToNext = useCallback(
    (currentId: string) => {
      const idx = filtered.findIndex((i) => i.id === currentId);
      const next = filtered[idx + 1] ?? filtered[idx - 1] ?? null;
      setSelectedId(next?.id ?? null);
    },
    [filtered]
  );

  const performApprove = useCallback(
    async (item: ReviewQueueItem) => {
      if (busy) return;
      setBusy(true);
      const res = await approveSubmissionAction(item.id);
      setBusy(false);
      setConfirmMissingOpen(false);
      if (!res.success) {
        toast.error(res.error || "Could not approve proof (it may already be reviewed).");
        router.refresh();
        return;
      }
      toast.success(`Approved! +${formatCoins(item.coinReward)} coins credited once.`);
      advanceToNext(item.id);
      router.refresh();
    },
    [busy, advanceToNext, router]
  );

  const requestApprove = useCallback(
    (item: ReviewQueueItem) => {
      const cl = getChecklist(item);
      if (cl.missing.length > 0) {
        setConfirmMissingOpen(true);
        return;
      }
      void performApprove(item);
    },
    [performApprove]
  );

  const performReject = async () => {
    if (!activeItem || busy) return;
    if (rejectReason.trim().length < 3) {
      toast.error("Please select or enter a rejection reason.");
      return;
    }
    setBusy(true);
    const res = await rejectSubmissionAction({
      submissionId: activeItem.id,
      reason: rejectReason.trim(),
    });
    setBusy(false);
    if (!res.success) {
      toast.error(res.error || "Could not reject proof (it may already be reviewed).");
      router.refresh();
      return;
    }
    toast.success("Proof rejected");
    setRejectOpen(false);
    setRejectReason("");
    advanceToNext(activeItem.id);
    router.refresh();
  };

  // Keyboard shortcuts: A approve, R reject, ArrowUp/ArrowDown move (ignored while typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || rejectOpen || confirmMissingOpen || lightboxUrl) {
        return;
      }
      if (!activeItem) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const idx = filtered.findIndex((i) => i.id === activeItem.id);
        if (idx >= 0 && idx < filtered.length - 1) setSelectedId(filtered[idx + 1].id);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const idx = filtered.findIndex((i) => i.id === activeItem.id);
        if (idx > 0) setSelectedId(filtered[idx - 1].id);
      } else if ((e.key === "a" || e.key === "A") && activeItem.status === "under_review") {
        e.preventDefault();
        requestApprove(activeItem);
      } else if ((e.key === "r" || e.key === "R") && activeItem.status === "under_review") {
        e.preventDefault();
        setRejectReason("");
        setRejectOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeItem, filtered, rejectOpen, confirmMissingOpen, lightboxUrl, requestApprove]);

  if (initialError) {
    return (
      <div className="mx-auto max-w-[1280px] space-y-5">
        <h1 className="text-[28px] font-bold text-ink">Task completions</h1>
        <Card className="flex flex-col items-center gap-3 p-10 text-center">
          <AlertCircle className="h-8 w-8 text-error-text" aria-hidden="true" />
          <p className="text-[14px] text-error-text">{initialError}</p>
          <Button variant="secondary" onClick={() => router.refresh()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* 1. Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Task completions
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Review proofs oldest first. Shortcuts: <kbd className="rounded border px-1 text-[11px]">A</kbd> approve,{" "}
            <kbd className="rounded border px-1 text-[11px]">R</kbd> reject,{" "}
            <kbd className="rounded border px-1 text-[11px]">↑/↓</kbd> navigate.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-[10px] border border-border-subtle bg-surface px-3.5 py-2">
            <p className="text-[11px] text-muted-text">Pending</p>
            <p className="text-[17px] font-bold tabular-nums text-warning-text">
              {pendingItems.length}
            </p>
          </div>
          <div className="rounded-[10px] border border-border-subtle bg-surface px-3.5 py-2">
            <p className="text-[11px] text-muted-text">Coins pending</p>
            <p className="text-[17px] font-bold tabular-nums text-terracotta">
              {formatCoins(pendingCoins)}
            </p>
          </div>
          <div className="rounded-[10px] border border-border-subtle bg-surface px-3.5 py-2">
            <p className="text-[11px] text-muted-text">Oldest waiting</p>
            <p className="text-[15px] font-bold text-ink">
              {pendingItems[0] ? formatWaiting(pendingItems[0].submittedAt, nowMs) : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-border-subtle bg-surface p-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label="Filter submissions" className="flex gap-1.5 overflow-x-auto">
          {(
            [
              { key: "under_review", label: "Pending", count: counts.under_review },
              { key: "completed", label: "Approved", count: counts.completed },
              { key: "rejected", label: "Rejected", count: counts.rejected },
              { key: "all", label: "All", count: counts.all },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                setTab(t.key);
                setSelectedId(null);
                setMobileDetailOpen(false);
              }}
              className={cn(
                "inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-3 text-[13px] font-medium transition-colors",
                tab === t.key ? "bg-aegean font-semibold text-white" : "bg-background text-muted-text hover:text-ink"
              )}
            >
              <span>{t.label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                  tab === t.key ? "bg-white/20 text-white" : "bg-surface text-muted-text"
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-text" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user or task..."
              className="h-9 pl-9"
            />
          </div>
          <select
            value={taskFilter}
            onChange={(e) => setTaskFilter(e.target.value)}
            aria-label="Filter by task"
            className="h-9 max-w-[180px] rounded-[9px] border border-border-subtle bg-surface px-2.5 text-[12px] font-medium"
          >
            <option value="all">All tasks</option>
            {taskOptions.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>
          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateFilter)}
            aria-label="Filter by date"
            className="h-9 rounded-[9px] border border-border-subtle bg-surface px-2.5 text-[12px] font-medium"
          >
            <option value="all">All time</option>
            <option value="today">Today</option>
            <option value="week">Last 7 days</option>
            <option value="month">Last 30 days</option>
          </select>
        </div>
      </div>

      {/* 2. Split-pane layout */}
      {filtered.length === 0 ? (
        <EmptyState
          title={tab === "under_review" ? "No proofs waiting" : "No submissions found"}
          description={
            tab === "under_review"
              ? "All submitted proofs have been reviewed."
              : "Try changing your search or filters."
          }
          icon={<CheckCircle2 className="h-8 w-8" />}
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-12">
          {/* Queue list (left) */}
          <Card
            className={cn(
              "max-h-[72vh] divide-y divide-border-subtle overflow-y-auto p-0 lg:col-span-4",
              mobileDetailOpen && "hidden lg:block"
            )}
          >
            {filtered.map((item) => {
              const isActive = activeItem?.id === item.id;
              const missing = getChecklist(item).missing;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setMobileDetailOpen(true);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors hover:bg-background/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aegean",
                    isActive && "border-l-4 border-l-aegean bg-aegean-tint/35"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14px] font-semibold text-ink">
                      {item.userName}
                    </span>
                    <span className="shrink-0 text-[12px] font-bold tabular-nums text-terracotta">
                      +{formatCoins(item.coinReward)}
                    </span>
                  </div>
                  <p className="truncate text-[12px] text-muted-text">{item.taskTitle}</p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-muted-text">
                      {formatWaiting(item.submittedAt, nowMs)}
                    </span>
                    <div className="flex items-center gap-1">
                      {missing.length > 0 && item.status === "under_review" && (
                        <Badge variant="error" className="px-1.5 py-0 text-[10px]">
                          Missing proof
                        </Badge>
                      )}
                      <SubmissionStatusBadge status={item.status} />
                    </div>
                  </div>
                </button>
              );
            })}
          </Card>

          {/* Selected proof panel (right) */}
          <Card
            className={cn(
              "flex flex-col overflow-hidden p-0 lg:col-span-8",
              !mobileDetailOpen && "hidden lg:flex"
            )}
          >
            {activeItem && (
              <>
                {/* Mobile back header */}
                <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-3 lg:hidden">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setMobileDetailOpen(false)}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to queue
                  </Button>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto p-5">
                  {/* Top meta */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <SubmissionStatusBadge status={activeItem.status} />
                        <Badge variant="accent">
                          <Coins aria-hidden="true" />+{formatCoins(activeItem.coinReward)} coins
                        </Badge>
                        <Badge variant="neutral" className="capitalize">
                          Required: {activeItem.proofType}
                        </Badge>
                      </div>
                      <h2 className="text-[20px] font-bold text-ink">{activeItem.taskTitle}</h2>
                    </div>
                    {activeItem.submittedAt && (
                      <span className="inline-flex items-center gap-1 text-[12px] text-muted-text">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatDateTime(activeItem.submittedAt)}
                      </span>
                    )}
                  </div>

                  {/* User summary (no UPI ID on this screen) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border-subtle bg-background/70 px-4 py-3 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-bold text-ink">{activeItem.userName}</p>
                      <p className="truncate text-[12px] text-muted-text">{activeItem.userEmail}</p>
                    </div>
                    <div className="flex items-center gap-3 text-[12px]">
                      <span className="font-semibold text-success-text">
                        {activeItem.userApprovedCount} approved
                      </span>
                      <span className="font-semibold text-error-text">
                        {activeItem.userRejectedCount} rejected
                      </span>
                    </div>
                  </div>

                  {/* Proof checklist + flags */}
                  {(() => {
                    const cl = getChecklist(activeItem);
                    const isShortText =
                      cl.hasText && (activeItem.proofText || "").trim().length < 10;
                    return (
                      <div className="space-y-2 rounded-[10px] border border-border-subtle p-3.5 text-[13px]">
                        <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
                          Proof checklist
                        </p>
                        <div className="flex flex-wrap gap-3">
                          {cl.needText && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 font-medium",
                                cl.hasText ? "text-success-text" : "text-error-text"
                              )}
                            >
                              {cl.hasText ? (
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-4 w-4" aria-hidden="true" />
                              )}
                              Text answer {cl.hasText ? "provided" : "missing"}
                            </span>
                          )}
                          {cl.needImage && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 font-medium",
                                cl.hasImage ? "text-success-text" : "text-error-text"
                              )}
                            >
                              {cl.hasImage ? (
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-4 w-4" aria-hidden="true" />
                              )}
                              Screenshot {cl.hasImage ? "uploaded" : "missing"}
                            </span>
                          )}
                        </div>
                        {(isShortText || activeItem.isDuplicateText || activeItem.isDuplicateImage) && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {isShortText && (
                              <Badge variant="error">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Very short text
                              </Badge>
                            )}
                            {activeItem.isDuplicateText && (
                              <Badge variant="error">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Duplicate text
                              </Badge>
                            )}
                            {activeItem.isDuplicateImage && (
                              <Badge variant="error">
                                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                Duplicate image
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Full-width Submitted Proof with Read more + Collapsible Task Instructions */}
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text">
                          Submitted proof
                        </h3>
                        {activeItem.proofText && (
                          <span className="text-[11px] tabular-nums text-muted-text">
                            {activeItem.proofText.trim().split(/\s+/).length} words
                          </span>
                        )}
                      </div>

                      {activeItem.proofText ? (
                        (() => {
                          const isLong = activeItem.proofText.length > 420;
                          const isExpanded = expandedProofId === activeItem.id;
                          return (
                            <div className="space-y-2">
                              <div className="relative rounded-[10px] border border-border-subtle bg-background/60 p-4">
                                <p
                                  className={cn(
                                    "whitespace-pre-wrap break-words text-[14px] leading-relaxed text-ink",
                                    isLong && !isExpanded && "max-h-[190px] overflow-hidden"
                                  )}
                                >
                                  {activeItem.proofText}
                                </p>
                                {isLong && !isExpanded && (
                                  <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-0 bottom-0 h-14 rounded-b-[10px] bg-gradient-to-t from-background via-background/85 to-transparent"
                                  />
                                )}
                              </div>

                              {isLong && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedProofId(isExpanded ? null : activeItem.id)
                                  }
                                  className="inline-flex min-h-[36px] items-center rounded-[8px] border border-aegean/30 bg-aegean-tint/50 px-3.5 text-[13px] font-semibold text-aegean transition-colors hover:bg-aegean hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                                >
                                  {isExpanded ? "Show less" : "Read more"}
                                </button>
                              )}

                              {extractUrls(activeItem.proofText).map((url) => (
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
                          );
                        })()
                      ) : (
                        <p className="text-[13px] text-muted-text">No text submitted.</p>
                      )}

                      {getProofSrc(activeItem.proofPath) ? (
                        <button
                          type="button"
                          onClick={() => setLightboxUrl(getProofSrc(activeItem.proofPath))}
                          className="group relative block w-full overflow-hidden rounded-[10px] border border-border-subtle bg-background"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getProofSrc(activeItem.proofPath)!}
                            alt="Submitted task proof"
                            className="max-h-[260px] w-full object-contain"
                          />
                          <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-ink/75 px-2 py-1 text-[11px] font-medium text-white">
                            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                            Zoom
                          </span>
                        </button>
                      ) : (
                        <p className="inline-flex items-center gap-1.5 text-[12px] text-muted-text">
                          <FileImage className="h-4 w-4" aria-hidden="true" />
                          No image uploaded
                        </p>
                      )}
                    </div>

                    <div className="rounded-[10px] border border-border-subtle bg-surface">
                      <button
                        type="button"
                        onClick={() => setShowInstructions((v) => !v)}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-[12px] font-semibold uppercase tracking-[0.04em] text-muted-text hover:text-ink"
                      >
                        <span>
                          Task instructions ({activeItem.taskInstructions.length})
                        </span>
                        <span className="text-[12px] font-semibold normal-case text-aegean">
                          {showInstructions ? "Hide" : "Show"}
                        </span>
                      </button>
                      {showInstructions && (
                        <div className="border-t border-border-subtle px-4 py-3">
                          {activeItem.taskInstructions.length > 0 ? (
                            <ol className="list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-ink/90">
                              {activeItem.taskInstructions.map((step, i) => (
                                <li key={i}>{step}</li>
                              ))}
                            </ol>
                          ) : (
                            <p className="text-[13px] text-muted-text">No step list provided.</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Decision history for already-reviewed items */}
                  {(activeItem.status === "completed" || activeItem.status === "rejected") && (
                    <div className="rounded-[10px] border border-border-subtle bg-background/60 px-4 py-3 text-[13px]">
                      <p className="text-muted-text">
                        {activeItem.status === "completed" ? "Approved" : "Rejected"}
                        {activeItem.reviewedByName ? ` by ${activeItem.reviewedByName}` : ""}
                        {activeItem.reviewedAt ? ` on ${formatDate(activeItem.reviewedAt)}` : ""}
                      </p>
                      {activeItem.rejectReason && (
                        <p className="mt-1 font-medium text-error-text">
                          Reason: {activeItem.rejectReason}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Sticky decision bar */}
                {activeItem.status === "under_review" && (
                  <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-border-subtle bg-surface px-5 py-3.5">
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy}
                      className="min-h-[42px]"
                      onClick={() => {
                        setRejectReason("");
                        setRejectOpen(true);
                      }}
                    >
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      Reject
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      isLoading={busy}
                      disabled={busy}
                      className="min-h-[42px]"
                      onClick={() => requestApprove(activeItem)}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Approve (+{formatCoins(activeItem.coinReward)})
                    </Button>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* Confirm approve with missing proof */}
      <Dialog open={confirmMissingOpen} onOpenChange={setConfirmMissingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-warning-text">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Approve incomplete proof?
            </DialogTitle>
            <DialogDescription>
              This submission is missing required proof items:{" "}
              <strong>{activeItem ? getChecklist(activeItem).missing.join(", ") : ""}</strong>. Are
              you sure you want to approve and credit coins anyway?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmMissingOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={busy}
              onClick={() => activeItem && void performApprove(activeItem)}
            >
              Approve anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject dialog with preset chips */}
      <Dialog open={rejectOpen} onOpenChange={(o) => !busy && setRejectOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject submission</DialogTitle>
            <DialogDescription>
              Provide a clear reason for {activeItem?.userName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="comp-reject-reason">Reason (required)</Label>
            <div className="flex flex-wrap gap-1.5">
              {REJECT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="rounded-full border border-border-subtle bg-background px-2.5 py-1 text-[12px] font-medium text-muted-text hover:border-aegean hover:text-ink"
                >
                  {preset}
                </button>
              ))}
            </div>
            <Textarea
              id="comp-reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain what needs to be fixed..."
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" disabled={busy} onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" isLoading={busy} disabled={busy} onClick={() => void performReject()}>
              Confirm reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fullscreen Image Lightbox */}
      <DialogPrimitive.Root open={Boolean(lightboxUrl)} onOpenChange={(o) => !o && setLightboxUrl(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/85" />
          <DialogPrimitive.Content className="fixed inset-4 z-50 flex items-center justify-center focus:outline-none">
            <DialogPrimitive.Title className="sr-only">Proof image preview</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Close preview"
              className="fixed right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-surface text-ink shadow-lg"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </DialogPrimitive.Close>
            {lightboxUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={lightboxUrl}
                alt="Full screen proof preview"
                className="max-h-full max-w-full rounded-[12px] object-contain"
              />
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
