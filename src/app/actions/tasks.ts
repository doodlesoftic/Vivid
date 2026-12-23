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
