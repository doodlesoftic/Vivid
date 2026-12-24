"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Coins,
  ListTodo,
  RefreshCw,
  Wallet,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/notifications";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn, formatDateTime } from "@/lib/utils";

export type NotificationKind =
  | "proof_approved"
  | "proof_rejected"
  | "withdrawal_paid"
  | "withdrawal_rejected"
  | "new_task"
  | "coins";

export type NotificationFilterKey = "all" | "unread" | "tasks" | "coins" | "withdrawals";
type GroupLabel = "Today" | "Yesterday" | "This week" | "Earlier";

export interface RawNotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface ParsedNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  reason: string | null;
  coins: number | null;
  coinsPositive: boolean;
  href: string;
  actionLabel: string | null;
  isRead: boolean;
  createdAt: string;
}

const INITIAL_VISIBLE = 20;
const GROUP_ORDER: GroupLabel[] = ["Today", "Yesterday", "This week", "Earlier"];

function maskUpiIds(text: string): string {
  return text.replace(/([a-zA-Z0-9._-]{2,250})@([a-zA-Z0-9]{2,64})/g, (_match, local: string, handle: string) => {
    if (local.length <= 2) return `••@${handle}`;
    if (local.length <= 4) return `${local.slice(0, 1)}••${local.slice(-1)}@${handle}`;
    return `${local.slice(0, 2)}••••${local.slice(-2)}@${handle}`;
  });
}

function classifyNotification(n: RawNotificationItem): NotificationKind {
  const t = n.title.toLowerCase();
  const b = n.body.toLowerCase();
  if (t.includes("withdrawal")) {
    if (t.includes("reject") || t.includes("refund") || b.includes("rejected")) return "withdrawal_rejected";
    return "withdrawal_paid";
  }
  if (t.includes("proof rejected") || (t.includes("rejected") && !t.includes("withdrawal"))) {
    return "proof_rejected";
  }
  if (t.includes("proof approved") || t.includes("task approved") || t.includes("task completed")) {
    return "proof_approved";
  }
  if (t.includes("new task")) return "new_task";
  return "coins";
}

function extractCoins(title: string, body: string): number | null {
  const text = `${title} ${body}`;
  const m = text.match(/(\d[\d,]*)\s*coins?/i) || text.match(/\+(\d[\d,]*)/);
  if (!m) return null;
  const val = Number(m[1].replace(/,/g, ""));
  return Number.isFinite(val) && val > 0 ? val : null;
}

function extractReason(body: string): { main: string; reason: string | null } {
  const m = body.match(/(?:reason|note)\s*[:\-]\s*(.+)$/i);
  if (!m) return { main: body.trim(), reason: null };
  const reason = m[1].trim();
  const main = body.slice(0, m.index).replace(/[\s·.—-]+$/, "").trim();
  return { main, reason: reason || null };
}

function parseNotification(n: RawNotificationItem): ParsedNotification {
  const kind = classifyNotification(n);
  const coins = extractCoins(n.title, n.body);
  const maskedBody = maskUpiIds(n.body || "");
  const { main, reason } = extractReason(maskedBody);

  // Avoid repeating title inside the message
  const rawMain = main
    .replace(new RegExp(`^${n.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[:.\\s-]*`, "i"), "")
    .trim();

  let title = n.title.trim();
  let message = rawMain;
  let href = "/wallet";
  let actionLabel: string | null = null;
  let coinsPositive = false;

  switch (kind) {
    case "proof_approved":
      title = "Proof approved";
      coinsPositive = true;
      message = rawMain || (coins ? `${coins} coins added to your wallet.` : "Your task proof was verified.");
      href = "/my-tasks?tab=completed";
      actionLabel = "View task";
      break;
    case "proof_rejected":
      title = "Proof rejected";
      message = rawMain || "Please review the reason and resubmit if the task is still open.";
      href = "/my-tasks?tab=rejected";
      actionLabel = "View task";
      break;
    case "withdrawal_paid":
      title = /accepted/i.test(n.title) ? "Withdrawal accepted" : "Withdrawal paid";
      message =
        /accepted/i.test(n.title)
          ? rawMain || (coins ? `${coins} coins accepted for payout to your UPI ID.` : "Your payout request is accepted.")
          : coins
            ? `Withdrawal paid: ${coins} coins sent to your UPI ID.${rawMain ? ` ${rawMain.replace(/^.*upi id\.?/i, "").trim()}` : ""}`.trim()
            : rawMain || "Your withdrawal has been sent to your UPI ID.";
      href = "/wallet";
      actionLabel = "View payout";
      break;
    case "withdrawal_rejected": {
      title = "Withdrawal rejected";
      coinsPositive = true;
      const isUpiIssue = /upi/i.test(`${reason ?? ""} ${n.body}`);
      message = coins
        ? `${coins} coins have been returned to your wallet.`
        : rawMain || "Your coins have been returned to your wallet.";
      href = "/wallet";
      actionLabel = isUpiIssue ? "Fix UPI ID" : "Request again";
      break;
    }
    case "new_task":
      title = "New task available";
      message = rawMain || "A new task is open. Check it out before slots fill up.";
      href = "/tasks";
      actionLabel = "View task";
      break;
    default:
      coinsPositive = !/deduct|withdraw|debit/i.test(`${n.title} ${n.body}`);
      message = rawMain || (coins ? `${coins} coins updated in your wallet.` : "");
      href = "/wallet";
      actionLabel = "View payout";
      break;
  }

  return {
    id: n.id,
    kind,
    title,
    message,
    reason,
    coins,
    coinsPositive,
    href,
    actionLabel,
    isRead: n.isRead,
    createdAt: n.createdAt,
  };
}

function getLocalDayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function getGroupLabel(iso: string, nowMs: number): GroupLabel {
  const now = new Date(nowMs);
  const d = new Date(iso);
  const diffDays = Math.round((getLocalDayStart(now) - getLocalDayStart(d)) / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "This week";
  return "Earlier";
}

function formatRelative(iso: string, nowMs: number): string {
  if (!nowMs) return formatDateTime(iso);
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function normalizeFilter(raw: string | null): NotificationFilterKey {
  if (raw === "unread" || raw === "tasks" || raw === "coins" || raw === "withdrawals") return raw;
  return "all";
}

function NotificationTypeIcon({ kind }: { kind: NotificationKind }) {
  switch (kind) {
    case "proof_approved":
      return (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-tint text-success-text"
        >
          <CheckCircle2 className="h-5 w-5" />
        </span>
      );
    case "proof_rejected":
      return (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-tint text-error-text"
        >
          <XCircle className="h-5 w-5" />
        </span>
      );
    case "withdrawal_paid":
      return (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-aegean-tint text-aegean"
        >
          <Wallet className="h-5 w-5" />
        </span>
      );
    case "withdrawal_rejected":
      return (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-tint text-error-text"
        >
          <Wallet className="h-5 w-5" />
        </span>
      );
    case "new_task":
      return (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700"
        >
          <ListTodo className="h-5 w-5" />
        </span>
      );
    default:
      return (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning-tint text-warning-text"
        >
          <Coins className="h-5 w-5" />
        </span>
      );
  }
}

export function UserNotificationsClient({
  items,
  initialError = null,
  serverNowMs = 0,
}: {
  items: RawNotificationItem[];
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

  const [localReadIds, setLocalReadIds] = useState<Set<string>>(() => new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);

  const activeFilter = normalizeFilter(searchParams.get("filter"));

  const setFilter = (key: NotificationFilterKey) => {
    const next = new URLSearchParams(searchParams.toString());
    if (key === "all") next.delete("filter");
    else next.set("filter", key);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    setVisibleCount(INITIAL_VISIBLE);
  };

  const parsed = useMemo(() => {
    return items.map((n) =>
      parseNotification({
        ...n,
        isRead: n.isRead || localReadIds.has(n.id),
      })
    );
  }, [items, localReadIds]);

  const counts = useMemo(() => {
    return {
      all: parsed.length,
      unread: parsed.filter((i) => !i.isRead).length,
      tasks: parsed.filter(
        (i) => i.kind === "proof_approved" || i.kind === "proof_rejected" || i.kind === "new_task"
      ).length,
      coins: parsed.filter(
        (i) => i.kind === "coins" || i.kind === "proof_approved" || (i.kind === "withdrawal_rejected" && i.coins !== null)
      ).length,
      withdrawals: parsed.filter(
        (i) => i.kind === "withdrawal_paid" || i.kind === "withdrawal_rejected"
      ).length,
    };
  }, [parsed]);

  const filtered = useMemo(() => {
    switch (activeFilter) {
      case "unread":
        return parsed.filter((i) => !i.isRead);
      case "tasks":
        return parsed.filter(
          (i) => i.kind === "proof_approved" || i.kind === "proof_rejected" || i.kind === "new_task"
        );
      case "coins":
        return parsed.filter(
          (i) =>
            i.kind === "coins" ||
            i.kind === "proof_approved" ||
            (i.kind === "withdrawal_rejected" && i.coins !== null)
        );
      case "withdrawals":
        return parsed.filter(
          (i) => i.kind === "withdrawal_paid" || i.kind === "withdrawal_rejected"
        );
      default:
        return parsed;
    }
  }, [parsed, activeFilter]);

  const visibleRows = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleRows.length);

  const grouped = useMemo(() => {
    const map = new Map<GroupLabel, ParsedNotification[]>();
    for (const label of GROUP_ORDER) map.set(label, []);
    for (const item of visibleRows) {
      const label = nowMs > 0 ? getGroupLabel(item.createdAt, nowMs) : "Earlier";
      map.get(label)?.push(item);
    }
    return GROUP_ORDER.map((label) => ({ label, rows: map.get(label) ?? [] })).filter(
      (g) => g.rows.length > 0
    );
  }, [visibleRows, nowMs]);

  const handleRowClick = async (item: ParsedNotification) => {
    if (!item.isRead) {
      setBusyId(item.id);
      setLocalReadIds((prev) => new Set(prev).add(item.id));
      const res = await markNotificationReadAction(item.id);
      setBusyId(null);
      if (!res.success) {
        toast.error(res.error || "Could not mark notification as read");
      } else {
        router.refresh();
      }
    }
    router.push(item.href);
  };

  const handleMarkAll = async () => {
    setBusyId("all");
    const res = await markAllNotificationsReadAction();
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not mark all as read");
      return;
    }
    setLocalReadIds(new Set(items.map((i) => i.id)));
    toast.success("All notifications marked as read");
    router.refresh();
  };

  if (initialError) {
    return (
      <div className="mx-auto max-w-[840px] space-y-6">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Notifications
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Updates on your tasks, coins and withdrawals.
          </p>
        </div>
        <Card className="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <AlertCircle className="h-8 w-8 text-error-text" aria-hidden="true" />
          <p className="text-[15px] font-semibold text-ink">Could not load notifications</p>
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

  const filterTabs: Array<{ key: NotificationFilterKey; label: string; count: number }> = [
    { key: "all", label: "All", count: counts.all },
    { key: "unread", label: "Unread", count: counts.unread },
    { key: "tasks", label: "Tasks", count: counts.tasks },
    { key: "coins", label: "Coins", count: counts.coins },
    { key: "withdrawals", label: "Withdrawals", count: counts.withdrawals },
  ];

  return (
    <div className="mx-auto max-w-[840px] space-y-5">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Notifications
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Updates on your tasks, coins and withdrawals.
          </p>
        </div>
        {counts.unread > 0 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="min-h-[44px] self-start sm:min-h-[40px] sm:self-auto"
            isLoading={busyId === "all"}
            onClick={() => void handleMarkAll()}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </Button>
        )}
      </div>

      {/* Segmented filter control */}
      <div
        role="tablist"
        aria-label="Filter notifications"
        className="flex items-center gap-1.5 overflow-x-auto rounded-[12px] border border-border-subtle bg-surface p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {filterTabs.map((t) => {
          const active = activeFilter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(t.key)}
              className={cn(
                "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[9px] px-3 text-[13px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean motion-reduce:transition-none sm:min-h-[36px]",
                active
                  ? "bg-aegean font-semibold text-white"
                  : "text-muted-text hover:bg-background hover:text-ink"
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

      {/* Empty / grouped list */}
      {filtered.length === 0 ? (
        <EmptyState
          title={activeFilter === "unread" ? "You're all caught up" : "No notifications here"}
          description={
            activeFilter === "unread"
              ? "You have no unread updates right now."
              : "Updates on your tasks, coins and withdrawals will appear here."
          }
          icon={<Bell className="h-8 w-8" />}
          action={
            activeFilter !== "all" ? (
              <Button
                type="button"
                variant="secondary"
                className="min-h-[44px]"
                onClick={() => setFilter("all")}
              >
                View all notifications
              </Button>
            ) : (
              <Button asChild variant="primary" className="min-h-[44px]">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <section key={group.label} className="space-y-2">
              <h2 className="px-1 text-[13px] font-semibold text-muted-text">{group.label}</h2>
              <Card className="divide-y divide-border-subtle overflow-hidden p-0">
                {group.rows.map((item) => (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => void handleRowClick(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        void handleRowClick(item);
                      }
                    }}
                    className={cn(
                      "flex min-h-[72px] cursor-pointer items-start gap-3.5 px-4 py-3.5 transition-colors duration-150 hover:bg-background/80 focus:bg-background/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aegean motion-reduce:transition-none sm:px-5",
                      !item.isRead && "bg-aegean-tint/35"
                    )}
                  >
                    <NotificationTypeIcon kind={item.kind} />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          {!item.isRead && (
                            <span
                              aria-label="Unread"
                              className="h-2 w-2 shrink-0 rounded-full bg-aegean"
                            />
                          )}
                          <p
                            className={cn(
                              "truncate text-[14px] text-ink",
                              !item.isRead ? "font-bold" : "font-medium"
                            )}
                          >
                            {item.title}
                          </p>
                        </div>

                        {/* Right: coin amount + desktop time */}
                        <div className="flex shrink-0 items-center gap-3">
                          {item.coins !== null && (
                            <span
                              className={cn(
                                "inline-flex items-center gap-0.5 text-[13px] font-bold tabular-nums",
                                item.coinsPositive ? "text-success-text" : "text-ink"
                              )}
                            >
                              {item.coinsPositive ? `+${item.coins}` : item.coins}
                            </span>
                          )}
                          <time
                            dateTime={item.createdAt}
                            title={formatDateTime(item.createdAt)}
                            className="hidden whitespace-nowrap text-[12px] text-muted-text sm:inline"
                          >
                            {formatRelative(item.createdAt, nowMs)}
                          </time>
                        </div>
                      </div>

                      {item.message && (
                        <p className="line-clamp-2 text-[13px] leading-snug text-muted-text">
                          {item.message}
                        </p>
                      )}

                      {item.reason && (
                        <p className="rounded-[8px] border border-error-text/20 bg-error-tint px-2.5 py-1 text-[12px] text-error-text">
                          <span className="font-semibold">Reason:</span> {item.reason}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        {item.actionLabel ? (
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-aegean">
                            {item.actionLabel}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        ) : (
                          <span />
                        )}

                        <time
                          dateTime={item.createdAt}
                          title={formatDateTime(item.createdAt)}
                          className="text-[12px] text-muted-text sm:hidden"
                        >
                          {formatRelative(item.createdAt, nowMs)}
                        </time>
                      </div>
                    </div>
                  </div>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}

      {remaining > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="secondary"
            className="min-h-[44px]"
            onClick={() => setVisibleCount((c) => c + INITIAL_VISIBLE)}
          >
            Load more ({remaining} remaining)
          </Button>
        </div>
      )}
    </div>
  );
}
