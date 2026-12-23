import { TasksManager, type AdminTaskItem } from "@/components/admin/tasks-manager";
import type { ProofType, TaskDifficulty, TaskStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback, normalizeInstructions } from "@/lib/types";

export default async function AdminTasksPage() {
  const supabase = await createClient();

  const [
    { data: tasksData },
    { data: categoriesData },
    { data: subsData },
    { data: profilesData },
  ] = await Promise.all([
    supabase.from("tasks").select("*").order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name"),
    supabase.from("task_submissions").select("task_id, user_id, status"),
    supabase.from("profiles").select("id, full_name"),
  ]);

  const catMap = new Map((categoriesData ?? []).map((c) => [c.id, c.name]));
  const profileMap = new Map((profilesData ?? []).map((p) => [p.id, p.full_name]));
  const completedMap = new Map<string, number>();
  const completedNamesMap = new Map<string, string[]>();
  const subCountMap = new Map<string, number>();

  for (const s of subsData ?? []) {
    subCountMap.set(s.task_id, (subCountMap.get(s.task_id) || 0) + 1);
    if (s.status === "completed") {
      completedMap.set(s.task_id, (completedMap.get(s.task_id) || 0) + 1);
      const userName = profileMap.get(s.user_id) || "User";
      const list = completedNamesMap.get(s.task_id) ?? [];
      if (!list.includes(userName)) {
        list.push(userName);
      }
      completedNamesMap.set(s.task_id, list);
    }
  }

  const tasks: AdminTaskItem[] = (tasksData ?? []).map((t) => {
    const categoryName = catMap.get(t.category_id) || "General";
    return {
      id: t.id,
      title: t.title,
      imagePath: t.image_path || categoryImageFallback(categoryName),
      shortDescription: t.short_description,
      instructions: normalizeInstructions(t.instructions),
      categoryId: t.category_id,
      categoryName,
      taskUrl: t.task_url || "",
      coinReward: t.coin_reward,
      proofType: t.proof_type as ProofType,
      startsAt: t.starts_at,
      endsAt: t.ends_at,
      maxCompletions: t.max_completions,
      difficulty: t.difficulty as TaskDifficulty,
      estMinutes: t.est_minutes,
      isFeatured: t.is_featured,
      status: t.status as TaskStatus,
      createdBy: t.created_by,
      createdAt: t.created_at,
      completedCount: completedMap.get(t.id) || 0,
      completedByNames: completedNamesMap.get(t.id) ?? [],
      submissionCount: subCountMap.get(t.id) || 0,
    };
  });

  return <TasksManager tasks={tasks} />;
}
