import { notFound } from "next/navigation";
import { TaskFormClient } from "@/components/admin/task-form-client";
import { requireAdminUser } from "@/lib/auth";
import type { ProofType, TaskDifficulty } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { normalizeInstructions } from "@/lib/types";

export default async function EditTaskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminUser();
  const { id } = await params;
  const supabase = await createClient();

  const { data: task } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!task) {
    notFound();
  }

  const { data: category } = await supabase
    .from("categories")
    .select("name")
    .eq("id", task.category_id)
    .maybeSingle();

  return (
    <TaskFormClient
      initialTask={{
        id: task.id,
        title: task.title,
        shortDescription: task.short_description,
        instructions: normalizeInstructions(task.instructions).join("\n"),
        category: category?.name || "General",
        taskUrl: task.task_url || "",
        coinReward: task.coin_reward,
        proofType: task.proof_type as ProofType,
        startsAt: task.starts_at.slice(0, 10),
        endsAt: task.ends_at.slice(0, 10),
        maxCompletions: task.max_completions,
        difficulty: task.difficulty as TaskDifficulty,
        estMinutes: task.est_minutes,
        isFeatured: task.is_featured,
        status:
          task.status === "archived"
            ? "unpublished"
            : (task.status as "draft" | "published" | "unpublished"),
        imagePath: task.image_path || "",
      }}
    />
  );
}
