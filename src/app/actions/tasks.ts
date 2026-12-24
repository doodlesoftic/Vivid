"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export interface TaskActionResult {
  success: boolean;
  error?: string;
  submissionId?: string;
}

export async function startTaskAction(taskId: string): Promise<TaskActionResult> {
  const user = await getSessionUser();
  if (!user || user.role !== "user" || user.status !== "approved") {
    return { success: false, error: "Only approved users can start tasks." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_task", {
    p_task_id: taskId,
  });

  if (error) {
    return { success: false, error: error.message || "Could not start task." };
  }

  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  return { success: true, submissionId: data?.id };
}

export async function submitProofAction(input: {
  submissionId: string;
  proofPath?: string | null;
  proofText?: string | null;
}): Promise<TaskActionResult> {
  const user = await getSessionUser();
  if (!user || user.role !== "user" || user.status !== "approved") {
    return { success: false, error: "Only approved users can submit proof." };
  }

  const supabase = await createClient();

  // Enforce task proof_type requirement on the server
  const { data: subRow } = await supabase
    .from("task_submissions")
    .select("task_id, user_id")
    .eq("id", input.submissionId)
    .maybeSingle();

  if (subRow && subRow.user_id === user.id) {
    const { data: taskRow } = await supabase
      .from("tasks")
      .select("proof_type")
      .eq("id", subRow.task_id)
      .maybeSingle();

    const proofType = taskRow?.proof_type;
    const hasText = Boolean((input.proofText || "").trim());
    const hasImage = Boolean((input.proofPath || "").trim());

    if (proofType === "text" && !hasText) {
      return { success: false, error: "This task requires a text answer." };
    }
    if (proofType === "screenshot" && !hasImage) {
      return { success: false, error: "This task requires a screenshot image." };
    }
    if (proofType === "both" && (!hasText || !hasImage)) {
      return {
        success: false,
        error: "This task requires both a text answer and a screenshot image.",
      };
    }
  }

  const { data, error } = await supabase.rpc("submit_proof", {
    p_submission_id: input.submissionId,
    p_proof_path: input.proofPath || "",
    p_proof_text: input.proofText || "",
  });

  if (error) {
    return { success: false, error: error.message || "Could not submit proof." };
  }

  revalidatePath("/tasks");
  if (data?.task_id) {
    revalidatePath(`/tasks/${data.task_id}`);
  }
  revalidatePath("/rejected");
  revalidatePath("/admin");
  revalidatePath("/admin/completions");
  revalidatePath("/admin/notifications");
  return { success: true, submissionId: data?.id };
}

export async function cancelTaskAction(
  taskId: string,
  reason = ""
): Promise<TaskActionResult> {
  const user = await getSessionUser();
  if (!user || user.role !== "user" || user.status !== "approved") {
    return { success: false, error: "Only approved users can cancel tasks." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_task", {
    p_task_id: taskId,
    p_reason: reason,
  });

  if (error) {
    return { success: false, error: error.message || "Could not cancel task." };
  }

  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/rejected");
  revalidatePath("/admin");
  revalidatePath("/admin/completions");
  revalidatePath("/admin/notifications");
  return { success: true, submissionId: data?.id };
}
