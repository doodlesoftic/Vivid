import type { ProofType, SubmissionStatus, TaskDifficulty, TaskStatus } from "@/lib/constants";

export interface TaskRecord {
  id: string;
  title: string;
  imagePath: string;
  shortDescription: string;
  instructions: string[];
  categoryId: string;
  categoryName: string;
  taskUrl: string;
  coinReward: number;
  proofType: ProofType;
  startsAt: string;
  endsAt: string;
  maxCompletions: number;
  difficulty: TaskDifficulty;
  estMinutes: number;
  isFeatured: boolean;
  status: TaskStatus;
  createdBy: string;
  createdAt: string;
}

export interface WalletTransactionRecord {
  id: string;
  userId: string;
  submissionId: string | null;
  taskTitle: string | null;
  amount: number;
  type: "task_reward" | "admin_credit" | "admin_deduct";
  note: string;
  createdAt: string;
}

export interface SubmissionSummary {
  id: string;
  taskId: string;
  userId: string;
  status: SubmissionStatus;
  proofPath: string | null;
  proofText: string | null;
  rejectReason: string | null;
  startedAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export function normalizeInstructions(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

export function categoryImageFallback(categoryName: string): string {
  const key = categoryName.toLowerCase();
  if (key.includes("social")) return "/images/task-instagram.svg";
  if (key.includes("content") || key.includes("blog")) return "/images/task-blog.svg";
  if (key.includes("video")) return "/images/task-video.svg";
  if (key.includes("survey")) return "/images/task-survey.svg";
  if (key.includes("bug")) return "/images/task-bug.svg";
  return "/images/task-feedback.svg";
}
