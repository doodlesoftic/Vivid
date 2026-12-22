"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import type { AccountStatus, TaskStatus } from "@/lib/constants";
import {
  createId,
  getTaskCompletionCount,
  getUserBalance,
  readDb,
  writeDb,
} from "@/lib/db";
import { reasonSchema, taskFormSchema, walletAdjustmentSchema } from "@/lib/schemas";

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

  const db = readDb();
  const profile = db.profiles.find((p) => p.id === input.userId && p.role === "user");
  if (!profile) return { success: false, error: "User not found." };

  profile.status = input.status;
  profile.statusReason =
    input.status === "approved" ? null : (input.reason || "").trim() || null;

  db.activityLogs.unshift({
    id: createId("log"),
    adminId: admin.id,
    adminName: admin.fullName,
    action: `Set user status to ${input.status}`,
    targetType: "user",
    targetId: profile.id,
    createdAt: new Date().toISOString(),
  });

  if (input.status === "approved") {
    db.notifications.unshift({
      id: createId("notif"),
      userId: profile.id,
      title: "Account approved",
      body: "Your Vivid account is approved. Start completing tasks to earn coins.",
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }

  writeDb(db);
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return { success: true };
}

export async function bulkApproveUsersAction(userIds: string[]): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };
  if (userIds.length === 0) return { success: false, error: "No users selected." };

  const db = readDb();
  let updated = 0;
  for (const id of userIds) {
    const profile = db.profiles.find((p) => p.id === id && p.role === "user");
    if (profile && profile.status !== "approved") {
      profile.status = "approved";
      profile.statusReason = null;
      updated += 1;
    }
  }

  if (updated > 0) {
    db.activityLogs.unshift({
      id: createId("log"),
      adminId: admin.id,
      adminName: admin.fullName,
      action: `Bulk approved ${updated} user(s)`,
      targetType: "user",
      targetId: "bulk",
      createdAt: new Date().toISOString(),
    });
    writeDb(db);
  }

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

  const db = readDb();
  const profile = db.profiles.find((p) => p.id === input.userId && p.role === "user");
  if (!profile) return { success: false, error: "User not found." };

  const currentBalance = getUserBalance(db, profile.id);
  if (currentBalance + parsed.data.amount < 0) {
    return { success: false, error: "Wallet balance cannot go below zero." };
  }

  db.walletTransactions.unshift({
    id: createId("txn"),
    userId: profile.id,
    submissionId: null,
    taskTitle: null,
    amount: parsed.data.amount,
    type: parsed.data.amount > 0 ? "admin_credit" : "admin_deduct",
    note: parsed.data.note,
    createdAt: new Date().toISOString(),
  });

  db.activityLogs.unshift({
    id: createId("log"),
    adminId: admin.id,
    adminName: admin.fullName,
    action: `Wallet adjustment (${parsed.data.amount > 0 ? "+" : ""}${parsed.data.amount} coins)`,
    targetType: "user",
    targetId: profile.id,
    createdAt: new Date().toISOString(),
  });

  writeDb(db);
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

  const db = readDb();
  let category = db.categories.find(
    (c) => c.name.toLowerCase() === data.category.toLowerCase()
  );
  if (!category) {
    category = { id: createId("cat"), name: data.category, isActive: true };
    db.categories.push(category);
  }

  const imageByCategory: Record<string, string> = {
    feedback: "/images/task-feedback.svg",
    social: "/images/task-instagram.svg",
    content: "/images/task-blog.svg",
    surveys: "/images/task-survey.svg",
    "bug report": "/images/task-bug.svg",
  };

  const task = {
    id: createId("task"),
    title: data.title,
    imagePath: imageByCategory[category.name.toLowerCase()] || "/images/task-feedback.svg",
    shortDescription: data.shortDescription,
    instructions: data.instructions
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    categoryId: category.id,
    categoryName: category.name,
    taskUrl: data.taskUrl || "",
    coinReward: data.coinReward,
    proofType: data.proofType,
    startsAt: new Date(data.startsAt).toISOString(),
    endsAt: new Date(data.endsAt).toISOString(),
    maxCompletions: data.maxCompletions,
    difficulty: data.difficulty,
    estMinutes: data.estMinutes,
    isFeatured: data.isFeatured,
    status: data.status,
    createdBy: admin.id,
    createdAt: new Date().toISOString(),
  };

  db.tasks.unshift(task);
  db.activityLogs.unshift({
    id: createId("log"),
    adminId: admin.id,
    adminName: admin.fullName,
    action: `Created task "${task.title}"`,
    targetType: "task",
    targetId: task.id,
    createdAt: new Date().toISOString(),
  });

  writeDb(db);
  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath("/tasks");
  return { success: true };
}

export async function toggleTaskStatusAction(input: {
  taskId: string;
  status: TaskStatus;
}): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const db = readDb();
  const task = db.tasks.find((t) => t.id === input.taskId);
  if (!task) return { success: false, error: "Task not found." };

  task.status = input.status;
  db.activityLogs.unshift({
    id: createId("log"),
    adminId: admin.id,
    adminName: admin.fullName,
    action: `Set task "${task.title}" to ${input.status}`,
    targetType: "task",
    targetId: task.id,
    createdAt: new Date().toISOString(),
  });

  writeDb(db);
  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath("/tasks");
  return { success: true };
}

export async function duplicateTaskAction(taskId: string): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const db = readDb();
  const task = db.tasks.find((t) => t.id === taskId);
  if (!task) return { success: false, error: "Task not found." };

  const copy = {
    ...task,
    id: createId("task"),
    title: `${task.title} (Copy)`,
    status: "draft" as const,
    createdBy: admin.id,
    createdAt: new Date().toISOString(),
  };

  db.tasks.unshift(copy);
  writeDb(db);
  revalidatePath("/admin/tasks");
  return { success: true };
}

export async function approveSubmissionAction(
  submissionId: string
): Promise<AdminActionResult> {
  const admin = await ensureAdmin();
  if (!admin) return { success: false, error: "Admin access required." };

  const db = readDb();
  const sub = db.submissions.find((s) => s.id === submissionId);
  if (!sub) return { success: false, error: "Submission not found." };

  // Idempotent guard: approving twice credits coins ONLY ONCE
  if (sub.status === "completed") {
    return { success: true };
  }
  if (sub.status !== "under_review") {
    return { success: false, error: "Only submissions under review can be approved." };
  }

  const task = db.tasks.find((t) => t.id === sub.taskId);
  if (!task) return { success: false, error: "Task not found." };

  if (getTaskCompletionCount(db, task.id) >= task.maxCompletions) {
    return { success: false, error: "Maximum completions reached for this task." };
  }

  sub.status = "completed";
  sub.rejectReason = null;
  sub.reviewedAt = new Date().toISOString();
  sub.reviewedBy = admin.id;

  // Unique submission_id check on wallet transactions
  const alreadyCredited = db.walletTransactions.some(
    (txn) => txn.submissionId === sub.id
  );
  if (!alreadyCredited) {
    db.walletTransactions.unshift({
      id: createId("txn"),
      userId: sub.userId,
      submissionId: sub.id,
      taskTitle: task.title,
      amount: task.coinReward,
      type: "task_reward",
      note: "Reward for approved task submission",
      createdAt: new Date().toISOString(),
    });
  }

  db.notifications.unshift({
    id: createId("notif"),
    userId: sub.userId,
    title: `Proof approved (+${task.coinReward} coins)`,
    body: `Your proof for "${task.title}" was approved.`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  db.activityLogs.unshift({
    id: createId("log"),
    adminId: admin.id,
    adminName: admin.fullName,
    action: `Approved submission (+${task.coinReward} coins)`,
    targetType: "submission",
    targetId: sub.id,
    createdAt: new Date().toISOString(),
  });

  writeDb(db);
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

  const db = readDb();
  const sub = db.submissions.find((s) => s.id === input.submissionId);
  if (!sub || sub.status !== "under_review") {
    return { success: false, error: "Submission is not awaiting review." };
  }

  sub.status = "rejected";
  sub.rejectReason = parsed.data.reason;
  sub.reviewedAt = new Date().toISOString();
  sub.reviewedBy = admin.id;

  db.notifications.unshift({
    id: createId("notif"),
    userId: sub.userId,
    title: "Proof rejected",
    body: `Reason: ${parsed.data.reason}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  db.activityLogs.unshift({
    id: createId("log"),
    adminId: admin.id,
    adminName: admin.fullName,
    action: "Rejected submission",
    targetType: "submission",
    targetId: sub.id,
    createdAt: new Date().toISOString(),
  });

  writeDb(db);
  revalidatePath("/admin");
  revalidatePath("/admin/completions");
  revalidatePath("/tasks");
  revalidatePath("/rejected");
  return { success: true };
}
