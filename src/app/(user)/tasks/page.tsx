import { TasksBrowser, type UserTaskCardItem } from "@/components/user/tasks-browser";
import { requireApprovedUser } from "@/lib/auth";
import { getTaskCompletionCount, readDb } from "@/lib/db";

export default async function UserTasksPage() {
  const user = await requireApprovedUser();
  const db = readDb();

  const publishedTasks = db.tasks.filter((t) => t.status === "published");
  const categories = Array.from(new Set(publishedTasks.map((t) => t.categoryName)));

  const items: UserTaskCardItem[] = publishedTasks.map((t) => {
    const completed = getTaskCompletionCount(db, t.id);
    const mySub = db.submissions.find((s) => s.taskId === t.id && s.userId === user.id);
    return {
      id: t.id,
      title: t.title,
      imagePath: t.imagePath,
      shortDescription: t.shortDescription,
      categoryName: t.categoryName,
      coinReward: t.coinReward,
      endsAt: t.endsAt,
      slotsLeft: Math.max(0, t.maxCompletions - completed),
      proofType: t.proofType,
      myStatus: mySub?.status ?? null,
    };
  });

  return <TasksBrowser tasks={items} categories={categories} />;
}
