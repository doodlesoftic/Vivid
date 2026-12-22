import Link from "next/link";
import { XCircle } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireApprovedUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";

export default async function RejectedTasksPage() {
  const user = await requireApprovedUser();
  const db = readDb();

  const rejected = db.submissions
    .filter((s) => s.userId === user.id && s.status === "rejected")
    .map((s) => ({
      ...s,
      task: db.tasks.find((t) => t.id === s.taskId),
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rejected Tasks"
        description="Review the rejection reason and resubmit proof before the task deadline."
      />

      {rejected.length === 0 ? (
        <EmptyState
          title="No rejected tasks"
          description="Great work! You have no rejected submissions right now."
          icon={<XCircle className="h-8 w-8" />}
          action={
            <Button asChild variant="primary">
              <Link href="/tasks">Browse tasks</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {rejected.map((item) => (
            <Card key={item.id} className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <SubmissionStatusBadge status="rejected" />
                {item.reviewedAt && (
                  <span className="text-[12px] text-muted-text">
                    Reviewed {formatDateTime(item.reviewedAt)}
                  </span>
                )}
              </div>
              <h2 className="text-[18px] font-bold text-ink">
                {item.task?.title || "Task"}
              </h2>
              <p className="rounded-[10px] border border-scarlet/25 bg-error-tint px-3.5 py-2.5 text-[14px] text-scarlet">
                <strong>Reason:</strong> {item.rejectReason || "Proof did not meet requirements."}
              </p>
              <div className="pt-1">
                <Button asChild variant="cta" size="sm">
                  <Link href={`/tasks/${item.taskId}`}>Resubmit proof</Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
