import Link from "next/link";
import { CheckCircle2, Coins } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireApprovedUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { formatCoins, formatDateTime } from "@/lib/utils";

export default async function CompletedTasksPage() {
  const user = await requireApprovedUser();
  const db = readDb();

  const completed = db.submissions
    .filter((s) => s.userId === user.id && s.status === "completed")
    .map((s) => ({
      ...s,
      task: db.tasks.find((t) => t.id === s.taskId),
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Completed Tasks"
        description="Verified tasks you have completed and earned coins for."
      />

      {completed.length === 0 ? (
        <EmptyState
          title="No completed tasks yet"
          description="Once an admin approves your submitted proof, completed tasks appear here."
          icon={<CheckCircle2 className="h-8 w-8" />}
          action={
            <Button asChild variant="primary">
              <Link href="/tasks">Browse tasks</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {completed.map((item) => (
            <Card key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <SubmissionStatusBadge status="completed" />
                  <Badge variant="accent">
                    <Coins aria-hidden="true" />
                    +{formatCoins(item.task?.coinReward || 0)} coins
                  </Badge>
                </div>
                <h2 className="text-[18px] font-bold text-ink">
                  {item.task?.title || "Task"}
                </h2>
                {item.reviewedAt && (
                  <p className="text-[13px] text-muted-text">
                    Approved on {formatDateTime(item.reviewedAt)}
                  </p>
                )}
              </div>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/tasks/${item.taskId}`}>View details</Link>
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
