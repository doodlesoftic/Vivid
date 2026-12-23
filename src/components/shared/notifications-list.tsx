"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/notifications";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsList({
  items,
  description,
}: {
  items: NotificationItem[];
  description: string;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const unreadCount = items.filter((i) => !i.isRead).length;

  const handleMarkOne = async (id: string) => {
    setBusyId(id);
    const res = await markNotificationReadAction(id);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not update notification");
      return;
    }
    router.refresh();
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
              isLoading={busyId === "all"}
              onClick={handleMarkAll}
            >
              <CheckCheck aria-hidden="true" />
              Mark all read ({unreadCount})
            </Button>
          ) : null
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Real-time alerts for tasks, submissions, approvals, and new users will appear here."
          icon={<Bell className="h-8 w-8" />}
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${
                item.isRead ? "bg-surface" : "border-aegean/45 bg-aegean-tint/45"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.isRead ? "neutral" : "solidPrimary"}>
                    {item.isRead ? "Read" : "New"}
                  </Badge>
                  <span className="text-[12px] text-muted-text">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
                <h2 className="text-[16px] font-bold text-ink">{item.title}</h2>
                <p className="text-[14px] text-muted-text">{item.body}</p>
              </div>
              {!item.isRead && (
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={busyId === item.id}
                  onClick={() => handleMarkOne(item.id)}
                  className="shrink-0"
                >
                  <CheckCircle2 aria-hidden="true" />
                  Mark read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
