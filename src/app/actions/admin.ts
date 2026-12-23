"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import type { AccountStatus, TaskStatus } from "@/lib/constants";
import { reasonSchema, taskFormSchema, walletAdjustmentSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback } from "@/lib/types";

export interface AdminActionResult {
  success: boolean;
  error?: string;
}

async function ensureAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function updateUserStatusAction(input: {
  userId: string;
  status: AccountStatus;
  reason?: string;
}): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  if (input.status === "rejected" || input.status === "blocked") {
    const parsed = reasonSchema.safeParse({ reason: input.reason || "" });
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || "Reason is required." };
    }
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      status: input.status,
      status_reason:
        input.status === "approved" ? null : (input.reason || "").trim() || null,
    })
    .eq("id", input.userId)
    .eq("role", "user");

  if (error) return { success: false, error: error.message };

  await supabase.from("activity_logs").insert({
    admin_id: admin.id,
    action: `Set user status to ${input.status}`,
    target_type: "user",
    target_id: input.userId,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { success: true };
}

export async function bulkApproveUsersAction(userIds: string[]): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };
  if (userIds.length === 0) return { success: false, error: "No users selected." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ status: "approved", status_reason: null })
    .in("id", userIds)
    .eq("role", "user");

  if (error) return { success: false, error: error.message };

  const label = userIds.length === 1 ? "user" : "users";
  await supabase.from("activity_logs").insert({
    admin_id: admin.id,
    action: `Bulk approved ${userIds.length} ${label}`,
    target_type: "user",
    target_id: "bulk",
  });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { success: true };
}

export async function bulkBlockUsersAction(input: {
  userIds: string[];
  reason: string;
}): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };
  if (input.userIds.length === 0) return { success: false, error: "No users selected." };

  const parsed = reasonSchema.safeParse({ reason: input.reason || "" });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Reason is required." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ status: "blocked", status_reason: parsed.data.reason })
    .in("id", input.userIds)
    .eq("role", "user");

  if (error) return { success: false, error: error.message };

  const label = input.userIds.length === 1 ? "user" : "users";
  await supabase.from("activity_logs").insert({
    admin_id: admin.id,
    action: `Bulk blocked ${input.userIds.length} ${label}`,
    target_type: "user",
    target_id: "bulk",
  });

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { success: true };
}

export async function adjustWalletAction(input: {
  userId: string;
  amount: number;
  note: string;
}): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const parsed = walletAdjustmentSchema.safeParse({
    amount: input.amount,
    note: input.note,
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Invalid adjustment." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_wallet", {
    p_user_id: input.userId,
    p_amount: parsed.data.amount,
    p_note: parsed.data.note,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/wallet");
  return { success: true };
}

export async function createTaskAction(rawInput: unknown): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const parsed = taskFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Check task fields." };
  }

  const data = parsed.data;
  if (new Date(data.endsAt).getTime() <= new Date(data.startsAt).getTime()) {
    return { success: false, error: "Deadline must be after the start date." };
  }

  const supabase = await createClient();

  let { data: category } = await supabase
    .from("categories")
    .select("id, name")
    .ilike("name", data.category)
    .maybeSingle();

  if (!category) {
    const { data: createdCat, error: catError } = await supabase
      .from("categories")
      .insert({ name: data.category, is_active: true })
      .select("id, name")
      .single();
    if (catError || !createdCat) {
      return { success: false, error: catError?.message || "Could not create category." };
    }
    category = createdCat;
  }

  const instructions = data.instructions
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const { data: createdTask, error } = await supabase
    .from("tasks")
    .insert({
      title: data.title,
      image_path: data.imagePath || categoryImageFallback(category.name),
      short_description: data.shortDescription,
      instructions,
      category_id: category.id,
      task_url: data.taskUrl || "",
      coin_reward: data.coinReward,
      proof_type: data.proofType,
      starts_at: new Date(data.startsAt).toISOString(),
      ends_at: new Date(data.endsAt).toISOString(),
      max_completions: data.maxCompletions,
      difficulty: data.difficulty,
      est_minutes: data.estMinutes,
      is_featured: data.isFeatured,
      status: data.status,
      created_by: admin.id,
    })
    .select("id, title")
    .single();

  if (error || !createdTask) {
    return { success: false, error: error?.message || "Could not create task." };
  }

  await supabase.from("activity_logs").insert({
    admin_id: admin.id,
    action: `Created task "${createdTask.title}"`,
    target_type: "task",
    target_id: createdTask.id,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/completions");
  revalidatePath("/home");
  revalidatePath("/tasks");
  revalidatePath("/my-tasks");
  return { success: true };
}

export async function toggleTaskStatusAction(input: {
  taskId: string;
  status: TaskStatus;
}): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const supabase = await createClient();
  const { data: task, error } = await supabase
    .from("tasks")
    .update({ status: input.status })
    .eq("id", input.taskId)
    .select("id, title")
    .single();

  if (error || !task) return { success: false, error: error?.message || "Task not found." };

  await supabase.from("activity_logs").insert({
    admin_id: admin.id,
    action: `Set task "${task.title}" to ${input.status}`,
    target_type: "task",
    target_id: task.id,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath("/tasks");
  return { success: true };
}

export async function duplicateTaskAction(taskId: string): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const supabase = await createClient();
  const { data: task, error: fetchError } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .single();

  if (fetchError || !task) return { success: false, error: "Task not found." };

  const { error } = await supabase.from("tasks").insert({
    title: `${task.title} (Copy)`,
    image_path: task.image_path,
    short_description: task.short_description,
    instructions: task.instructions,
    category_id: task.category_id,
    task_url: task.task_url,
    coin_reward: task.coin_reward,
    proof_type: task.proof_type,
    starts_at: task.starts_at,
    ends_at: task.ends_at,
    max_completions: task.max_completions,
    difficulty: task.difficulty,
    est_minutes: task.est_minutes,
    is_featured: task.is_featured,
    status: "draft",
    created_by: admin.id,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin/tasks");
  return { success: true };
}

export async function updateTaskAction(
  taskId: string,
  rawInput: unknown
): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const parsed = taskFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Check task fields." };
  }

  const data = parsed.data;
  if (new Date(data.endsAt).getTime() <= new Date(data.startsAt).getTime()) {
    return { success: false, error: "Deadline must be after the start date." };
  }

  const supabase = await createClient();

  let { data: category } = await supabase
    .from("categories")
    .select("id, name")
    .ilike("name", data.category)
    .maybeSingle();

  if (!category) {
    const { data: createdCat, error: catError } = await supabase
      .from("categories")
      .insert({ name: data.category, is_active: true })
      .select("id, name")
      .single();
    if (catError || !createdCat) {
      return { success: false, error: catError?.message || "Could not create category." };
    }
    category = createdCat;
  }

  const instructions = data.instructions
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const { error } = await supabase
    .from("tasks")
    .update({
      title: data.title,
      image_path: data.imagePath || categoryImageFallback(category.name),
      short_description: data.shortDescription,
      instructions,
      category_id: category.id,
      task_url: data.taskUrl || "",
      coin_reward: data.coinReward,
      proof_type: data.proofType,
      starts_at: new Date(data.startsAt).toISOString(),
      ends_at: new Date(data.endsAt).toISOString(),
      max_completions: data.maxCompletions,
      difficulty: data.difficulty,
      est_minutes: data.estMinutes,
      is_featured: data.isFeatured,
      status: data.status,
    })
    .eq("id", taskId);

  if (error) return { success: false, error: error.message };

  await supabase.from("activity_logs").insert({
    admin_id: admin.id,
    action: `Updated task "${data.title}"`,
    target_type: "task",
    target_id: taskId,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath(`/admin/tasks/${taskId}/edit`);
  revalidatePath("/admin/completions");
  revalidatePath("/home");
  revalidatePath("/tasks");
  revalidatePath("/my-tasks");
  revalidatePath(`/tasks/${taskId}`);
  return { success: true };
}

export async function deleteTaskAction(
  taskId: string
): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_task_permanently", {
    p_task_id: taskId,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/completions");
  revalidatePath("/tasks");
  revalidatePath("/completed");
  revalidatePath("/rejected");
  revalidatePath("/notifications");
  return { success: true };
}

export async function approveSubmissionAction(
  submissionId: string
): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_submission", {
    p_submission_id: submissionId,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/completions");
  revalidatePath("/admin/users");
  revalidatePath("/tasks");
  revalidatePath("/completed");
  revalidatePath("/wallet");
  return { success: true };
}

export async function rejectSubmissionAction(input: {
  submissionId: string;
  reason: string;
}): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const parsed = reasonSchema.safeParse({ reason: input.reason });
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message || "Reason is required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_submission", {
    p_submission_id: input.submissionId,
    p_reason: parsed.data.reason,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/admin/completions");
  revalidatePath("/tasks");
  revalidatePath("/rejected");
  return { success: true };
}

export async function updateGoogleReviewUrlAction(
  url: string
): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const clean = url.trim();
  if (clean && !/^https?:\/\//i.test(clean)) {
    return { success: false, error: "Please enter a valid URL starting with https://" };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("app_settings")
    .upsert({
      key: "google_review_url",
      value: clean,
      updated_at: new Date().toISOString(),
      updated_by: admin.id,
    });

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin");
  revalidatePath("/tasks");
  return { success: true };
}
