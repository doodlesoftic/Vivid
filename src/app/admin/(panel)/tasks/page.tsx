import { TasksManager, type AdminTaskItem } from "@/components/admin/tasks-manager";
import { getTaskCompletionCount, readDb } from "@/lib/db";

export default function AdminTasksPage() {
  const db = readDb();
  const tasks: AdminTaskItem[] = db.tasks.map((t) => ({
    ...t,
    completedCount: getTaskCompletionCount(db, t.id),
    submissionCount: db.submissions.filter((s) => s.taskId === t.id).length,
  }));

  return <TasksManager tasks={tasks} />;
}
