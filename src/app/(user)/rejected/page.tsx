import Link from "next/link";
import { XCircle } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/utils";

export default async function RejectedTasksPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const { data: subs } = await supabase
    .from("task_submissions")
    .select("id, task_id, reject_reason, reviewed_at")
    .eq("user_id", user.id)
    .eq("status", "rejected")
    .order("reviewed_at", { ascending: false });

  const taskIds = Array.from(new Set((subs ?? []).map((s) => s.task_id)));
  const { data: tasks } = taskIds.length
    ? await supabase.from("tasks").select("id, title").in("id", taskIds)
    : { data: [] as { id: string; title: string }[] };

  const taskMap = new Map((tasks ?? []).map((t) => [t.id, t]));
  const rejected = (subs ?? []).map((s) => ({
    ...s,
    task: taskMap.get(s.task_id),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rejected / Cancelled Tasks"
        description="Review rejected or cancelled tasks and resubmit proof before the task deadline."
      />

      {rejected.length === 0 ? (
        <EmptyState
          title="No rejected or cancelled tasks"
          description="Great work! You have no rejected or cancelled tasks right now."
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
                {item.reviewed_at && (
                  <span className="text-[12px] text-muted-text">
                    Reviewed {formatDateTime(item.reviewed_at)}
                  </span>
                )}
              </div>
              <h2 className="text-[18px] font-bold text-ink">
                {item.task?.title || "Task"}
              </h2>
              <p className="rounded-[10px] border border-scarlet/25 bg-error-tint px-3.5 py-2.5 text-[14px] text-scarlet">
                <strong>Reason:</strong> {item.reject_reason || "Proof did not meet requirements."}
              </p>
              <div className="pt-1">
                <Button asChild variant="cta" size="sm">
                  <Link href={`/tasks/${item.task_id}`}>Resubmit proof</Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
