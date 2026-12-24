import { Suspense } from "react";
import { TasksBrowser, type UserTaskCardItem } from "@/components/user/tasks-browser";
import { requireApprovedUser } from "@/lib/auth";
import type { SubmissionStatus, TaskDifficulty } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback, normalizeInstructions } from "@/lib/types";

export default async function UserTasksPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [tasksRes, categoriesRes, mySubsRes, takenSubsRes] = await Promise.all([
    supabase
      .from("tasks")
      .select(
        "id, title, image_path, short_description, instructions, category_id, task_url, coin_reward, proof_type, ends_at, max_completions, difficulty, est_minutes, status, created_at"
      )
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name").eq("is_active", true),
    supabase
      .from("task_submissions")
      .select("task_id, status, reject_reason")
      .eq("user_id", user.id),
    supabase.rpc("get_task_taken_slots"),
  ]);

  const initialError =
    tasksRes.error?.message ||
    categoriesRes.error?.message ||
    mySubsRes.error?.message ||
    takenSubsRes.error?.message ||
    null;

  const catMap = new Map((categoriesRes.data ?? []).map((c) => [c.id, c.name]));
  const mySubMap = new Map(
    (mySubsRes.data ?? []).map((s) => [
      s.task_id,
      {
        status: s.status as SubmissionStatus,
        rejectReason: s.reject_reason as string | null,
      },
    ])
  );
  const completedCountMap = new Map<string, number>();
  for (const row of (takenSubsRes.data as Array<{ task_id: string; taken_count: number }> | null) ??
    []) {
    completedCountMap.set(row.task_id, Number(row.taken_count || 0));
  }

  const items: UserTaskCardItem[] = (tasksRes.data ?? []).map((t) => {
    const categoryName = catMap.get(t.category_id) || "General";
    const taken = completedCountMap.get(t.id) || 0;
    const sub = mySubMap.get(t.id);
    return {
      id: t.id,
      title: t.title,
      imagePath: t.image_path || categoryImageFallback(categoryName),
      shortDescription: t.short_description,
      instructions: normalizeInstructions(t.instructions),
      categoryName,
      taskUrl: t.task_url || "",
      coinReward: Number(t.coin_reward || 0),
      endsAt: t.ends_at,
      slotsLeft: Math.max(0, Number(t.max_completions || 0) - taken),
      maxCompletions: Number(t.max_completions || 0),
      proofType: t.proof_type,
      difficulty: (t.difficulty as TaskDifficulty) || null,
      estMinutes: typeof t.est_minutes === "number" ? t.est_minutes : null,
      myStatus: sub?.status ?? null,
      rejectReason: sub?.rejectReason ?? null,
    };
  });

  const categories = Array.from(new Set(items.map((t) => t.categoryName)));
  const serverNowMs = new Date().getTime();

  return (
    <Suspense>
      <TasksBrowser
        tasks={items}
        categories={categories}
        initialError={initialError}
        serverNowMs={serverNowMs}
      />
    </Suspense>
  );
}
