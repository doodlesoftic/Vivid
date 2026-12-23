"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Coins,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  deleteTaskAction,
  duplicateTaskAction,
  toggleTaskStatusAction,
} from "@/app/actions/admin";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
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
import type { TaskRecord } from "@/lib/types";
import { formatCoins, formatDate } from "@/lib/utils";

export interface AdminTaskItem extends TaskRecord {
  completedCount: number;
  completedByNames: string[];
  submissionCount: number;
}

export function TasksManager({ tasks }: { tasks: AdminTaskItem[] }) {
  const router = useRouter();
  const [deleteTarget, setDeleteTarget] = useState<AdminTaskItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await deleteTaskAction(deleteTarget.id);
    setBusyId(null);
    setDeleteTarget(null);
    if (!res.success) {
      toast.error(res.error || "Could not delete task");
      return;
    }
    toast.success("Task permanently deleted.");
    router.refresh();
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Add new tasks, publish or unpublish assignments, and track completion slots."
        actions={
          <Button asChild variant="cta">
            <Link href="/admin/tasks/new">
              <Plus aria-hidden="true" />
              Add task
            </Link>
          </Button>
        }
      />

      {tasks.length === 0 ? (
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
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tasks.map((task) => (
            <Card key={task.id} className="flex flex-col justify-between p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">{task.categoryName}</Badge>
                    <TaskStatusBadge status={task.status} />
                  </div>
                  <Badge variant="accent">
                    <Coins aria-hidden="true" />
                    {formatCoins(task.coinReward)}
                  </Badge>
                </div>

                <div>
                  <h2 className="text-[18px] font-bold text-ink">{task.title}</h2>
                  <p className="mt-1 text-[14px] text-muted-text">{task.shortDescription}</p>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-text">
                  <span>
                    Proof: <strong className="capitalize text-ink">{task.proofType}</strong>
                  </span>
                  <span>
                    Slots:{" "}
                    <strong className="text-ink tabular-nums">
                      {task.completedCount}/{task.maxCompletions}
                    </strong>
                  </span>
                  <span>
                    Ends: <strong className="text-ink">{formatDate(task.endsAt)}</strong>
                  </span>
                </div>

                {task.completedByNames.length > 0 && (
                  <div className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-[8px] border border-success/25 bg-success-tint px-3 py-1.5 text-[13px] text-success">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Task completed by{" "}
                      <strong className="font-semibold">
                        {task.completedByNames.join(", ")}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-border-subtle pt-4">
                <Button asChild size="sm" variant="primary">
                  <Link href={`/admin/tasks/${task.id}/edit`}>
                    <Pencil aria-hidden="true" />
                    Edit
                  </Link>
                </Button>
                {task.status !== "published" && task.status !== "archived" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={busyId === task.id}
                    onClick={() => handleStatus(task.id, "published")}
                  >
                    <Eye aria-hidden="true" />
                    Publish
                  </Button>
                )}
                {task.status === "published" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={busyId === task.id}
                    onClick={() => handleStatus(task.id, "unpublished")}
                  >
                    <EyeOff aria-hidden="true" />
                    Unpublish
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={busyId === task.id}
                  onClick={() => handleDuplicate(task.id)}
                >
                  <Copy aria-hidden="true" />
                  Duplicate
                </Button>
                {task.status !== "archived" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={busyId === task.id}
                    onClick={() => handleStatus(task.id, "archived")}
                  >
                    <Archive aria-hidden="true" />
                    Archive
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  className="border-error-text/30 text-error-text hover:bg-error-tint"
                  isLoading={busyId === task.id}
                  onClick={() => setDeleteTarget(task)}
                >
                  <Trash2 aria-hidden="true" />
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Permanent Delete Confirmation Alert Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this task permanently?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete &ldquo;{deleteTarget?.title}&rdquo;? It
              will be removed from the database. Earned wallet coins are kept safe.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="border-error-text/40 bg-error-text text-white hover:bg-error-text/90"
              isLoading={!!busyId}
              onClick={handleConfirmDelete}
            >
              <Trash2 aria-hidden="true" />
              Yes, delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
