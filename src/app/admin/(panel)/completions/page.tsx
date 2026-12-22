import {
  CompletionsManager,
  type ReviewQueueItem,
} from "@/components/admin/completions-manager";
import { readDb } from "@/lib/db";

export default function AdminCompletionsPage() {
  const db = readDb();

  // Oldest first for pending review queue
  const items: ReviewQueueItem[] = [...db.submissions]
    .sort((a, b) => {
      const aTime = new Date(a.submittedAt || a.startedAt).getTime();
      const bTime = new Date(b.submittedAt || b.startedAt).getTime();
      return aTime - bTime;
    })
    .map((s) => {
      const task = db.tasks.find((t) => t.id === s.taskId);
      const user = db.profiles.find((p) => p.id === s.userId);
      return {
        id: s.id,
        taskTitle: task?.title || "Task",
        coinReward: task?.coinReward || 0,
        userName: user?.fullName || "User",
        userEmail: user?.email || "",
        status: s.status,
        proofPath: s.proofPath,
        proofText: s.proofText,
        rejectReason: s.rejectReason,
        submittedAt: s.submittedAt,
        reviewedAt: s.reviewedAt,
      };
    });

  return <CompletionsManager items={items} />;
}
