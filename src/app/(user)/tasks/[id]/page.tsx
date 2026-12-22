import { notFound } from "next/navigation";
import { TaskDetailClient } from "@/components/user/task-detail-client";
import { requireApprovedUser } from "@/lib/auth";
import { getTaskCompletionCount, readDb } from "@/lib/db";

export default async function UserTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireApprovedUser();
  const { id } = await params;
  const db = readDb();

  const sub = db.submissions.find((s) => s.taskId === id && s.userId === user.id);
  const task = db.tasks.find(
    (t) => t.id === id && (t.status === "published" || Boolean(sub))
  );
  if (!task) notFound();

  const completed = getTaskCompletionCount(db, task.id);
  const isExpired = new Date(task.endsAt).getTime() < new Date().getTime();

  return (
    <TaskDetailClient
      task={{
        id: task.id,
        title: task.title,
        imagePath: task.imagePath,
        shortDescription: task.shortDescription,
        instructions: task.instructions,
        categoryName: task.categoryName,
        taskUrl: task.taskUrl,
        coinReward: task.coinReward,
        proofType: task.proofType,
        endsAt: task.endsAt,
        slotsLeft: Math.max(0, task.maxCompletions - completed),
        isExpired,
      }}
      submission={
        sub
          ? {
              id: sub.id,
              status: sub.status,
              proofPath: sub.proofPath,
              proofText: sub.proofText,
              rejectReason: sub.rejectReason,
            }
          : null
      }
    />
  );
}
