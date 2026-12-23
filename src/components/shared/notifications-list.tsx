"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/notifications";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn, formatDateTime, toLocalDateKey } from "@/lib/utils";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  href?: string;
}

function getGroupLabel(iso: string): "Today" | "Yesterday" | "Earlier" {
  const key = toLocalDateKey(iso);
  const today = new Date();
  const todayKey = toLocalDateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const yesterdayKey = toLocalDateKey(yesterday);

  if (key === todayKey) return "Today";
  if (key === yesterdayKey) return "Yesterday";
  return "Earlier";
}

export function NotificationsList({
  items,
  description,
}: {
  items: NotificationItem[];
  description: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const unreadCount = items.filter((i) => !i.isRead).length;
  const visible = useMemo(
    () => (tab === "unread" ? items.filter((i) => !i.isRead) : items),
    [items, tab]
  );

  const grouped = useMemo(() => {
    const groups: Array<{ label: "Today" | "Yesterday" | "Earlier"; rows: NotificationItem[] }> = [
      { label: "Today", rows: [] },
      { label: "Yesterday", rows: [] },
      { label: "Earlier", rows: [] },
    ];
    for (const item of visible) {
      const label = getGroupLabel(item.createdAt);
      groups.find((g) => g.label === label)?.rows.push(item);
    }
    return groups.filter((g) => g.rows.length > 0);
  }, [visible]);

  const handleRowClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      setBusyId(item.id);
      const res = await markNotificationReadAction(item.id);
      setBusyId(null);
      if (!res.success) {
        toast.error(res.error || "Could not mark notification as read");
        return;
      }
      router.refresh();
    }
    if (item.href) {
      router.push(item.href);
    }
  };

  const handleMarkAll = async () => {
    setBusyId("all");
    const res = await markAllNotificationsReadAction();
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not mark all as read");
      return;
    }
    toast.success("All notifications marked as read");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description={description}
        actions={
          unreadCount > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-[40px]"
              isLoading={busyId === "all"}
              onClick={handleMarkAll}
            >
              <CheckCheck aria-hidden="true" />
              Mark all read ({unreadCount})
            </Button>
          ) : null
        }
      />

      {/* Tabs: All & Unread */}
      <div className="flex gap-2" role="tablist" aria-label="Filter notifications">
        {(
          [
            { key: "all", label: "All", count: items.length },
            { key: "unread", label: "Unread", count: unreadCount },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border px-3.5 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                active
                  ? "border-aegean bg-aegean text-white font-semibold"
                  : "border-border-subtle bg-surface text-muted-text hover:text-ink"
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

      {visible.length === 0 ? (
        <EmptyState
          title={tab === "unread" ? "You're all caught up" : "No notifications yet"}
          description={
            tab === "unread"
              ? "No unread notifications right now."
              : "Updates for approved proofs, coins, and alerts will appear here."
          }
          icon={<Bell className="h-8 w-8" />}
        />
      ) : (
        <div className="space-y-5">
          {grouped.map((group) => (
            <section key={group.label} className="space-y-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-wide text-muted-text">
                {group.label}
              </h2>
              <Card className="divide-y divide-border-subtle overflow-hidden p-0">
                {group.rows.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleRowClick(item)}
                    className={cn(
                      "flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-background/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aegean sm:px-5",
                      !item.isRead && "bg-aegean-tint/35"
                    )}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                          item.isRead ? "bg-transparent" : "bg-aegean"
                        )}
                      />
                      <div className="min-w-0">
                        <p
                          className={cn(
                            "text-[14px] text-ink",
                            !item.isRead ? "font-semibold" : "font-medium"
                          )}
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[13px] text-muted-text">{item.body}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[12px] text-muted-text whitespace-nowrap">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </button>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
