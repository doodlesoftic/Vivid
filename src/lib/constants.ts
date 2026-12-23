export type UserRole = "user" | "admin";
export type AccountStatus = "pending" | "approved" | "rejected" | "blocked" | "draft";
export type TaskStatus = "draft" | "published" | "unpublished" | "archived";
export type SubmissionStatus = "in_progress" | "under_review" | "completed" | "rejected";
export type ProofType = "screenshot" | "text" | "both";
export type TaskDifficulty = "easy" | "medium" | "hard";

export interface NavItem {
  label: string;
  href: string;
  iconName:
    | "home"
    | "list-todo"
    | "check-circle"
    | "x-circle"
    | "clipboard-check"
    | "wallet"
    | "bell"
    | "user"
    | "layout-dashboard"
    | "users"
    | "file-check"
    | "tags"
    | "history";
  mobilePrimary?: boolean;
}

export const USER_NAV_ITEMS: NavItem[] = [
  { label: "Home", href: "/home", iconName: "home", mobilePrimary: true },
  { label: "Tasks", href: "/tasks", iconName: "list-todo", mobilePrimary: true },
  { label: "My tasks", href: "/my-tasks", iconName: "clipboard-check", mobilePrimary: true },
  { label: "Wallet", href: "/wallet", iconName: "wallet", mobilePrimary: true },
  { label: "Notifications", href: "/notifications", iconName: "bell", mobilePrimary: true },
];

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/admin", iconName: "layout-dashboard", mobilePrimary: true },
  { label: "Users", href: "/admin/users", iconName: "users", mobilePrimary: true },
  { label: "Tasks", href: "/admin/tasks", iconName: "list-todo", mobilePrimary: true },
  { label: "Completions", href: "/admin/completions", iconName: "file-check", mobilePrimary: true },
  { label: "Withdrawals", href: "/admin/withdrawals", iconName: "wallet" },
  { label: "Notifications", href: "/admin/notifications", iconName: "bell" },
];

export const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_PROOF_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const DEFAULT_PAGE_SIZE = 10;
