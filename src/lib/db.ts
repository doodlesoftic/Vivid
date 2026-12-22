import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import type {
  AccountStatus,
  ProofType,
  SubmissionStatus,
  TaskDifficulty,
  TaskStatus,
  UserRole,
} from "@/lib/constants";

export interface ProfileRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  statusReason: string | null;
  createdAt: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  isActive: boolean;
}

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

export interface SubmissionRecord {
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
  reviewedBy: string | null;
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

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLogRecord {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

export interface VividDatabase {
  profiles: ProfileRecord[];
  categories: CategoryRecord[];
  tasks: TaskRecord[];
  submissions: SubmissionRecord[];
  walletTransactions: WalletTransactionRecord[];
  notifications: NotificationRecord[];
  activityLogs: ActivityLogRecord[];
}

export interface PublicProfile {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  statusReason: string | null;
  createdAt: string;
  balance: number;
}

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "vivid-data")
    : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "vivid-db.json");
export const PROOF_UPLOAD_DIR = path.join(DATA_DIR, "proofs");

// In-memory fallback for ephemeral serverless environments
let memoryDb: VividDatabase | null = null;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const key = Buffer.from(keyHex, "hex");
  if (derived.length !== key.length) return false;
  return crypto.timingSafeEqual(derived, key);
}

function buildSeedDatabase(): VividDatabase {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
  const daysAhead = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();

  const adminId = "admin-001";
  const user1Id = "user-001";
  const user2Id = "user-002";
  const user3Id = "user-003";
  const pending1Id = "user-004";
  const pending2Id = "user-005";

  const categories: CategoryRecord[] = [
    { id: "cat-feedback", name: "Feedback", isActive: true },
    { id: "cat-social", name: "Social", isActive: true },
    { id: "cat-content", name: "Content", isActive: true },
    { id: "cat-survey", name: "Surveys", isActive: true },
    { id: "cat-qa", name: "Bug Report", isActive: true },
  ];

  const profiles: ProfileRecord[] = [
    {
      id: adminId,
      fullName: process.env.SEED_ADMIN_FULL_NAME || "Vivid Admin",
      phone: process.env.SEED_ADMIN_PHONE || "9000000000",
      email: (process.env.SEED_ADMIN_EMAIL || "admin@vivid.app").toLowerCase(),
      passwordHash: hashPassword(process.env.SEED_ADMIN_PASSWORD || "Admin123!"),
      role: "admin",
      status: "approved",
      statusReason: null,
      createdAt: daysAgo(30),
    },
    {
      id: user1Id,
      fullName: "Aarav Sharma",
      phone: "9876543210",
      email: "aarav@vivid.app",
      passwordHash: hashPassword("Vivid123!"),
      role: "user",
      status: "approved",
      statusReason: null,
      createdAt: daysAgo(21),
    },
    {
      id: user2Id,
      fullName: "Priya Nair",
      phone: "9876543211",
      email: "priya@vivid.app",
      passwordHash: hashPassword("Vivid123!"),
      role: "user",
      status: "approved",
      statusReason: null,
      createdAt: daysAgo(15),
    },
    {
      id: user3Id,
      fullName: "Rohan Verma",
      phone: "9876543212",
      email: "rohan@vivid.app",
      passwordHash: hashPassword("Vivid123!"),
      role: "user",
      status: "approved",
      statusReason: null,
      createdAt: daysAgo(10),
    },
    {
      id: pending1Id,
      fullName: "Meera Patel",
      phone: "9876543213",
      email: "meera@vivid.app",
      passwordHash: hashPassword("Vivid123!"),
      role: "user",
      status: "pending",
      statusReason: null,
      createdAt: daysAgo(2),
    },
    {
      id: pending2Id,
      fullName: "Kabir Singh",
      phone: "9876543214",
      email: "kabir@vivid.app",
      passwordHash: hashPassword("Vivid123!"),
      role: "user",
      status: "pending",
      statusReason: null,
      createdAt: daysAgo(1),
    },
  ];

  const tasks: TaskRecord[] = [
    {
      id: "task-001",
      title: "Share private feedback about our website",
      imagePath: "/images/task-feedback.svg",
      shortDescription: "Browse Vivid for 2 minutes and share three honest thoughts on layout and speed.",
      instructions: [
        "Open the Vivid homepage and explore the layout.",
        "Note one thing you liked and one thing we can improve.",
        "Submit your concise written feedback as proof.",
      ],
      categoryId: "cat-feedback",
      categoryName: "Feedback",
      taskUrl: "https://example.com/feedback",
      coinReward: 50,
      proofType: "text",
      startsAt: daysAgo(14),
      endsAt: daysAhead(30),
      maxCompletions: 100,
      difficulty: "easy",
      estMinutes: 5,
      isFeatured: true,
      status: "published",
      createdBy: adminId,
      createdAt: daysAgo(14),
    },
    {
      id: "task-002",
      title: "Follow our Instagram page",
      imagePath: "/images/task-instagram.svg",
      shortDescription: "Follow our official Instagram handle and upload a clear screenshot showing the Following state.",
      instructions: [
        "Visit our official Instagram profile link.",
        "Tap Follow on the profile page.",
        "Take a screenshot showing the Following button and upload it.",
      ],
      categoryId: "cat-social",
      categoryName: "Social",
      taskUrl: "https://instagram.com",
      coinReward: 20,
      proofType: "screenshot",
      startsAt: daysAgo(12),
      endsAt: daysAhead(25),
      maxCompletions: 200,
      difficulty: "easy",
      estMinutes: 2,
      isFeatured: true,
      status: "published",
      createdBy: adminId,
      createdAt: daysAgo(12),
    },
    {
      id: "task-003",
      title: "Comment on our latest blog post",
      imagePath: "/images/task-blog.svg",
      shortDescription: "Read our latest post and leave a thoughtful comment, then upload a screenshot.",
      instructions: [
        "Open our latest blog article.",
        "Write a relevant comment with at least one full sentence.",
        "Upload a screenshot showing your published comment.",
      ],
      categoryId: "cat-content",
      categoryName: "Content",
      taskUrl: "https://example.com/blog",
      coinReward: 15,
      proofType: "screenshot",
      startsAt: daysAgo(10),
      endsAt: daysAhead(20),
      maxCompletions: 150,
      difficulty: "easy",
      estMinutes: 4,
      isFeatured: false,
      status: "published",
      createdBy: adminId,
      createdAt: daysAgo(10),
    },
    {
      id: "task-004",
      title: "Watch our intro video and answer one question",
      imagePath: "/images/task-video.svg",
      shortDescription: "Watch the 90-second intro video and answer what the main wallet rule is.",
      instructions: [
        "Watch the short intro video from start to finish.",
        "Identify how coins are credited to your wallet.",
        "Write your answer in the text proof box.",
      ],
      categoryId: "cat-content",
      categoryName: "Content",
      taskUrl: "https://example.com/intro",
      coinReward: 25,
      proofType: "text",
      startsAt: daysAgo(8),
      endsAt: daysAhead(22),
      maxCompletions: 120,
      difficulty: "easy",
      estMinutes: 3,
      isFeatured: false,
      status: "published",
      createdBy: adminId,
      createdAt: daysAgo(8),
    },
    {
      id: "task-005",
      title: "Complete a short online survey",
      imagePath: "/images/task-survey.svg",
      shortDescription: "Answer 5 quick questions about your preferred task categories and upload the completion screen.",
      instructions: [
        "Open the survey form link.",
        "Complete all 5 multiple-choice questions.",
        "Upload a screenshot of the Thank You confirmation screen.",
      ],
      categoryId: "cat-survey",
      categoryName: "Surveys",
      taskUrl: "https://example.com/survey",
      coinReward: 30,
      proofType: "screenshot",
      startsAt: daysAgo(6),
      endsAt: daysAhead(18),
      maxCompletions: 80,
      difficulty: "medium",
      estMinutes: 5,
      isFeatured: true,
      status: "published",
      createdBy: adminId,
      createdAt: daysAgo(6),
    },
    {
      id: "task-006",
      title: "Report a bug on our website",
      imagePath: "/images/task-bug.svg",
      shortDescription: "Spot a layout glitch, broken link, or typo. Share steps to reproduce and a screenshot.",
      instructions: [
        "Test any page on desktop or mobile width.",
        "Capture a clear screenshot of the issue.",
        "Describe what happened and the steps to reproduce it.",
      ],
      categoryId: "cat-qa",
      categoryName: "Bug Report",
      taskUrl: "https://example.com",
      coinReward: 60,
      proofType: "both",
      startsAt: daysAgo(5),
      endsAt: daysAhead(40),
      maxCompletions: 50,
      difficulty: "hard",
      estMinutes: 10,
      isFeatured: false,
      status: "published",
      createdBy: adminId,
      createdAt: daysAgo(5),
    },
  ];

  const submissions: SubmissionRecord[] = [
    {
      id: "sub-001",
      taskId: "task-001",
      userId: user1Id,
      status: "completed",
      proofPath: null,
      proofText:
        "The blue sidebar and warm linen background feel calm and readable. Loading speed is instant on mobile. Adding a category chip count on Tasks would be helpful.",
      rejectReason: null,
      startedAt: daysAgo(9),
      submittedAt: daysAgo(9),
      reviewedAt: daysAgo(8),
      reviewedBy: adminId,
    },
    {
      id: "sub-002",
      taskId: "task-004",
      userId: user1Id,
      status: "completed",
      proofPath: null,
      proofText: "Coins are credited only after an admin reviews and approves the submitted proof.",
      rejectReason: null,
      startedAt: daysAgo(5),
      submittedAt: daysAgo(5),
      reviewedAt: daysAgo(4),
      reviewedBy: adminId,
    },
    {
      id: "sub-003",
      taskId: "task-003",
      userId: user1Id,
      status: "rejected",
      proofPath: null,
      proofText: "Left a comment on the post.",
      rejectReason: "Please include a screenshot clearly showing your published comment.",
      startedAt: daysAgo(3),
      submittedAt: daysAgo(3),
      reviewedAt: daysAgo(2),
      reviewedBy: adminId,
    },
    {
      id: "sub-004",
      taskId: "task-001",
      userId: user2Id,
      status: "under_review",
      proofPath: null,
      proofText:
        "Love the typography and spacing. Clear contrast on buttons. One suggestion: show estimated minutes on the task card itself.",
      rejectReason: null,
      startedAt: daysAgo(1),
      submittedAt: daysAgo(1),
      reviewedAt: null,
      reviewedBy: null,
    },
  ];

  const walletTransactions: WalletTransactionRecord[] = [
    {
      id: "txn-001",
      userId: user1Id,
      submissionId: "sub-001",
      taskTitle: "Share private feedback about our website",
      amount: 50,
      type: "task_reward",
      note: "Reward for approved task submission",
      createdAt: daysAgo(8),
    },
    {
      id: "txn-002",
      userId: user1Id,
      submissionId: "sub-002",
      taskTitle: "Watch our intro video and answer one question",
      amount: 25,
      type: "task_reward",
      note: "Reward for approved task submission",
      createdAt: daysAgo(4),
    },
  ];

  const notifications: NotificationRecord[] = [
    {
      id: "notif-001",
      userId: user1Id,
      title: "Account approved",
      body: "Your Vivid account is approved. You can now start tasks and earn coins.",
      isRead: true,
      createdAt: daysAgo(20),
    },
    {
      id: "notif-002",
      userId: user1Id,
      title: "Proof approved (+50 coins)",
      body: "Your submission for 'Share private feedback about our website' was approved.",
      isRead: false,
      createdAt: daysAgo(8),
    },
  ];

  const activityLogs: ActivityLogRecord[] = [
    {
      id: "log-001",
      adminId,
      adminName: "Vivid Admin",
      action: "Approved submission (+50 coins)",
      targetType: "submission",
      targetId: "sub-001",
      createdAt: daysAgo(8),
    },
    {
      id: "log-002",
      adminId,
      adminName: "Vivid Admin",
      action: "Approved submission (+25 coins)",
      targetType: "submission",
      targetId: "sub-002",
      createdAt: daysAgo(4),
    },
    {
      id: "log-003",
      adminId,
      adminName: "Vivid Admin",
      action: "Rejected submission",
      targetType: "submission",
      targetId: "sub-003",
      createdAt: daysAgo(2),
    },
  ];

  return {
    profiles,
    categories,
    tasks,
    submissions,
    walletTransactions,
    notifications,
    activityLogs,
  };
}

export function readDb(): VividDatabase {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.mkdirSync(PROOF_UPLOAD_DIR, { recursive: true });

    if (!fs.existsSync(DB_PATH)) {
      const seed = memoryDb ?? buildSeedDatabase();
      fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), "utf8");
      memoryDb = seed;
      return seed;
    }

    const raw = fs.readFileSync(DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as VividDatabase;
    memoryDb = parsed;
    return parsed;
  } catch {
    if (!memoryDb) {
      memoryDb = buildSeedDatabase();
    }
    return memoryDb;
  }
}

export function writeDb(db: VividDatabase): void {
  memoryDb = db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tempPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tempPath, DB_PATH);
  } catch {
    // Keep updated state in memory if disk is read-only
  }
}

export function getUserBalance(db: VividDatabase, userId: string): number {
  return db.walletTransactions
    .filter((txn) => txn.userId === userId)
    .reduce((sum, txn) => sum + txn.amount, 0);
}

export function toPublicProfile(db: VividDatabase, profile: ProfileRecord): PublicProfile {
  return {
    id: profile.id,
    fullName: profile.fullName,
    phone: profile.phone,
    email: profile.email,
    role: profile.role,
    status: profile.status,
    statusReason: profile.statusReason,
    createdAt: profile.createdAt,
    balance: getUserBalance(db, profile.id),
  };
}

export function getTaskCompletionCount(db: VividDatabase, taskId: string): number {
  return db.submissions.filter(
    (s) => s.taskId === taskId && s.status === "completed"
  ).length;
}

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}
