"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { createId, getTaskCompletionCount, readDb, writeDb } from "@/lib/db";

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

  const db = readDb();
  const task = db.tasks.find((t) => t.id === taskId);
  if (!task || task.status !== "published") {
    return { success: false, error: "This task is not available." };
  }
  if (new Date(task.endsAt).getTime() < Date.now()) {
    return { success: false, error: "This task has expired." };
  }
  if (getTaskCompletionCount(db, task.id) >= task.maxCompletions) {
    return { success: false, error: "All slots for this task are full." };
  }

  const existing = db.submissions.find(
    (s) => s.taskId === taskId && s.userId === user.id
  );
  if (existing) {
    return { success: false, error: "You have already started this task." };
  }

  const sub = {
    id: createId("sub"),
    taskId: task.id,
    userId: user.id,
    status: "in_progress" as const,
    proofPath: null,
    proofText: null,
    rejectReason: null,
    startedAt: new Date().toISOString(),
    submittedAt: null,
    reviewedAt: null,
    reviewedBy: null,
  };

  db.submissions.unshift(sub);
  writeDb(db);
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${taskId}`);
  return { success: true, submissionId: sub.id };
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

  const db = readDb();
  const sub = db.submissions.find(
    (s) => s.id === input.submissionId && s.userId === user.id
  );
  if (!sub) {
    return { success: false, error: "Submission not found." };
  }
  if (sub.status !== "in_progress" && sub.status !== "rejected") {
    return { success: false, error: "This submission cannot be edited right now." };
  }

  const task = db.tasks.find((t) => t.id === sub.taskId);
  if (!task) {
    return { success: false, error: "Task not found." };
  }
  if (new Date(task.endsAt).getTime() < Date.now()) {
    return { success: false, error: "The deadline for this task has passed." };
  }

  const cleanText = (input.proofText || "").trim();
  const cleanPath = (input.proofPath || "").trim() || sub.proofPath;

  if (task.proofType === "text" && cleanText.length < 3) {
    return { success: false, error: "Please enter a written answer as proof." };
  }
  if (task.proofType === "screenshot" && !cleanPath) {
    return { success: false, error: "Please upload a screenshot image as proof." };
  }
  if (task.proofType === "both" && (!cleanPath || cleanText.length < 3)) {
    return { success: false, error: "Please provide both a screenshot and written proof." };
  }

  sub.status = "under_review";
  sub.proofPath = cleanPath || null;
  sub.proofText = cleanText || null;
  sub.rejectReason = null;
  sub.submittedAt = new Date().toISOString();

  writeDb(db);
  revalidatePath("/tasks");
  revalidatePath(`/tasks/${task.id}`);
  revalidatePath("/rejected");
  revalidatePath("/admin");
  revalidatePath("/admin/completions");
  return { success: true, submissionId: sub.id };
}
