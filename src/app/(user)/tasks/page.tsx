import { TasksBrowser, type UserTaskCardItem } from "@/components/user/tasks-browser";
import { requireApprovedUser } from "@/lib/auth";
import type { SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback } from "@/lib/types";

export default async function UserTasksPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [{ data: tasksData }, { data: categoriesData }, { data: mySubsData }, { data: allCompletedData }] =
    await Promise.all([
      supabase
        .from("tasks")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false }),
      supabase.from("categories").select("id, name"),
      supabase
        .from("task_submissions")
        .select("task_id, status")
        .eq("user_id", user.id),
      supabase
        .from("task_submissions")
        .select("task_id")
        .eq("status", "completed"),
    ]);

  const catMap = new Map((categoriesData ?? []).map((c) => [c.id, c.name]));
  const mySubMap = new Map(
    (mySubsData ?? []).map((s) => [s.task_id, s.status as SubmissionStatus])
  );
  const completedCountMap = new Map<string, number>();
  for (const row of allCompletedData ?? []) {
    completedCountMap.set(row.task_id, (completedCountMap.get(row.task_id) || 0) + 1);
  }

  const items: UserTaskCardItem[] = (tasksData ?? []).map((t) => {
    const categoryName = catMap.get(t.category_id) || "General";
    const completed = completedCountMap.get(t.id) || 0;
    return {
      id: t.id,
      title: t.title,
      imagePath: t.image_path || categoryImageFallback(categoryName),
      shortDescription: t.short_description,
      categoryName,
      coinReward: t.coin_reward,
      endsAt: t.ends_at,
      slotsLeft: Math.max(0, t.max_completions - completed),
      proofType: t.proof_type,
      myStatus: mySubMap.get(t.id) ?? null,
    };
  });

  const categories = Array.from(new Set(items.map((t) => t.categoryName)));

  return <TasksBrowser tasks={items} categories={categories} />;
}
