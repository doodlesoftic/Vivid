import { notFound } from "next/navigation";
import { TaskDetailClient } from "@/components/user/task-detail-client";
import { requireApprovedUser } from "@/lib/auth";
import type { ProofType, SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback, normalizeInstructions } from "@/lib/types";

export default async function UserTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireApprovedUser();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: task }, { data: sub }, { count: completedCount }] = await Promise.all([
    supabase.from("tasks").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("task_submissions")
      .select("id, status, proof_path, proof_text, reject_reason")
      .eq("task_id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("task_submissions")
      .select("id", { count: "exact", head: true })
      .eq("task_id", id)
      .in("status", ["under_review", "completed"]),
  ]);

  if (!task || (task.status !== "published" && !sub)) {
    notFound();
  }

  const { data: cat } = await supabase
    .from("categories")
    .select("name")
    .eq("id", task.category_id)
    .maybeSingle();

  const categoryName = cat?.name || "General";
  const isExpired = new Date(task.ends_at).getTime() < new Date().getTime();

  return (
    <TaskDetailClient
      task={{
        id: task.id,
        title: task.title,
        imagePath: task.image_path || categoryImageFallback(categoryName),
        shortDescription: task.short_description,
        instructions: normalizeInstructions(task.instructions),
        categoryName,
        taskUrl: task.task_url || "",
        coinReward: task.coin_reward,
        proofType: task.proof_type as ProofType,
        endsAt: task.ends_at,
        slotsLeft: Math.max(0, task.max_completions - (completedCount || 0)),
        isExpired,
      }}
      submission={
        sub
          ? {
              id: sub.id,
              status: sub.status as SubmissionStatus,
              proofPath: sub.proof_path,
              proofText: sub.proof_text,
              rejectReason: sub.reject_reason,
            }
          : null
      }
    />
  );
}
