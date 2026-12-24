"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  Edit3,
  Eye,
  MoreVertical,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  adjustWalletAction,
  bulkApproveUsersAction,
  bulkBlockUsersAction,
  updateUserStatusAction,
} from "@/app/actions/admin";
import { AddUserDrawer } from "@/components/admin/add-user-drawer";
import { Pagination } from "@/components/shared/pagination";
import { AccountStatusBadge, SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PublicProfile } from "@/lib/auth";
import type { AccountStatus, SubmissionStatus, UserRole } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCoins, formatDate, formatDateTime, toLocalDateKey } from "@/lib/utils";

const PAGE_SIZE = 25;

export interface AdminUserTransaction {
  id: string;
  userId: string;
  amount: number;
  type: string;
  note: string;
  createdAt: string;
}

export interface AdminUserSubmission {
  id: string;
  userId: string;
  taskTitle: string;
  coinReward: number;
  status: SubmissionStatus;
  rejectReason: string | null;
  startedAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export interface AdminUserWithdrawal {
  id: string;
  userId: string;
  amount: number;
  upiId: string;
  status: "pending" | "accepted" | "paid" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

type StatusTab = "all" | "approved" | "pending" | "draft" | "blocked";
type SortField = "joined" | "completed" | "balance";
type SortDir = "asc" | "desc";
type JoinedFilter = "all" | "7" | "30" | "90";
type BalanceFilter = "all" | "zero" | "low" | "high";
type DrawerTab = "overview" | "tasks" | "wallet" | "withdrawals";

function getInitials(name: string, email: string): string {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

function formatTxnType(type: string): string {
  switch (type) {
    case "task_reward":
      return "Task reward";
    case "admin_credit":
      return "Admin credit";
    case "admin_deduct":
      return "Admin deduction";
    case "withdrawal":
      return "Withdrawal";
    case "withdrawal_refund":
      return "Withdrawal refund";
    default:
      return type.replace(/_/g, " ");
  }
}

export function UsersManager({
  initialUsers,
  initialTransactions,
  initialSubmissions,
  initialWithdrawals = [],
  serverNowMs = 0,
  initialError = null,
}: {
  initialUsers: PublicProfile[];
  initialTransactions: AdminUserTransaction[];
  initialSubmissions: AdminUserSubmission[];
  initialWithdrawals?: AdminUserWithdrawal[];
  serverNowMs?: number;
  initialError?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [users, setUsers] = useState(initialUsers);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [withdrawals, setWithdrawals] = useState(initialWithdrawals);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [nowMs, setNowMs] = useState(serverNowMs);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // URL-synced filters
  const statusTab = (searchParams.get("tab") as StatusTab) || "all";
  const urlQ = searchParams.get("q") ?? "";
  const joinedFilter = (searchParams.get("joined") as JoinedFilter) || "all";
  const balanceFilter = (searchParams.get("balance") as BalanceFilter) || "all";
  const sortField = (searchParams.get("sort") as SortField) || "joined";
  const sortDir = (searchParams.get("dir") as SortDir) || "desc";
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [searchInput, setSearchInput] = useState(urlQ);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // User drawer
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("overview");

  // Edit status modal
  const [editUser, setEditUser] = useState<PublicProfile | null>(null);
  const [editStatus, setEditStatus] = useState<AccountStatus>("approved");
  const [editReason, setEditReason] = useState("");

  // Block confirmation modal
  const [blockModal, setBlockModal] = useState<
    | { mode: "single"; user: PublicProfile }
    | { mode: "bulk"; userIds: string[]; count: number }
    | null
  >(null);
  const [blockReason, setBlockReason] = useState("");

  // Wallet adjustment modal
  const [walletUser, setWalletUser] = useState<PublicProfile | null>(null);
  const [walletMode, setWalletMode] = useState<"add" | "deduct">("add");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  // Add user drawer & delete user confirmation
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PublicProfile | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [deleting, setDeleting] = useState(false);

  const updateUrl = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (
          !v ||
          v === "all" ||
          (k === "sort" && v === "joined") ||
          (k === "dir" && v === "desc") ||
          (k === "page" && v === "1")
        ) {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [searchParams, router, pathname]
  );

  // Debounced search -> URL
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput.trim() !== urlQ) {
        updateUrl({ q: searchInput.trim() || null, page: "1" });
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, urlQ, updateUrl]);

  // Close row action menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const onClick = () => setOpenMenuId(null);
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, [openMenuId]);

  const refetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const supabase = createClient();
      const [profilesRes, txnsRes, subsRes, tasksRes, wdRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, phone, email, upi_id, role, status, status_reason, created_at")
          .eq("role", "user")
          .order("created_at", { ascending: false }),
        supabase
          .from("wallet_transactions")
          .select("id, user_id, amount, type, note, created_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("task_submissions")
          .select("id, task_id, user_id, status, reject_reason, started_at, submitted_at, reviewed_at")
          .order("started_at", { ascending: false }),
        supabase.from("tasks").select("id, title, coin_reward"),
        supabase
          .from("withdrawal_requests")
          .select("id, user_id, amount, upi_id, status, admin_note, created_at, reviewed_at")
          .order("created_at", { ascending: false }),
      ]);

      const err =
        profilesRes.error?.message ||
        txnsRes.error?.message ||
        subsRes.error?.message ||
        tasksRes.error?.message ||
        wdRes.error?.message ||
        null;
      if (err) {
        setLoadError(err);
        return;
      }

      const balanceMap = new Map<string, number>();
      const nextTxns: AdminUserTransaction[] = (txnsRes.data ?? []).map((t) => {
        const amt = Number(t.amount || 0);
        balanceMap.set(t.user_id, (balanceMap.get(t.user_id) || 0) + amt);
        return {
          id: t.id,
          userId: t.user_id,
          amount: amt,
          type: t.type,
          note: t.note,
          createdAt: t.created_at,
        };
      });

      const taskMap = new Map((tasksRes.data ?? []).map((t) => [t.id, t]));
      const nextSubs: AdminUserSubmission[] = (subsRes.data ?? []).map((s) => {
        const task = taskMap.get(s.task_id);
        return {
          id: s.id,
          userId: s.user_id,
          taskTitle: task?.title || "Task",
          coinReward: Number(task?.coin_reward || 0),
          status: s.status as SubmissionStatus,
          rejectReason: s.reject_reason,
          startedAt: s.started_at,
          submittedAt: s.submitted_at,
          reviewedAt: s.reviewed_at,
        };
      });

      const nextWd: AdminUserWithdrawal[] = (wdRes.data ?? []).map((w) => ({
        id: w.id,
        userId: w.user_id,
        amount: Number(w.amount || 0),
        upiId: w.upi_id,
        status: w.status as AdminUserWithdrawal["status"],
        adminNote: w.admin_note,
        createdAt: w.created_at,
        reviewedAt: w.reviewed_at,
      }));

      const nextUsers: PublicProfile[] = (profilesRes.data ?? []).map((p) => ({
        id: p.id,
        fullName: p.full_name,
        phone: p.phone,
        email: p.email,
        upiId: p.upi_id ?? null,
        role: p.role as UserRole,
        status: p.status as AccountStatus,
        statusReason: p.status_reason,
        createdAt: p.created_at,
        balance: balanceMap.get(p.id) || 0,
      }));

      setUsers(nextUsers);
      setTransactions(nextTxns);
      setSubmissions(nextSubs);
      setWithdrawals(nextWd);
      setLoadError(null);
      router.refresh();
    } finally {
      setIsRefreshing(false);
    }
  }, [router]);

  // Per-user stats maps
  const statsByUser = useMemo(() => {
    const map = new Map<string, { completed: number; pendingProofs: number; pendingWd: number }>();
    for (const s of submissions) {
      const cur = map.get(s.userId) ?? { completed: 0, pendingProofs: 0, pendingWd: 0 };
      if (s.status === "completed") cur.completed += 1;
      if (s.status === "under_review") cur.pendingProofs += 1;
      map.set(s.userId, cur);
    }
    for (const w of withdrawals) {
      if (w.status === "pending" || w.status === "accepted") {
        const cur = map.get(w.userId) ?? { completed: 0, pendingProofs: 0, pendingWd: 0 };
        cur.pendingWd += 1;
        map.set(w.userId, cur);
      }
    }
    return map;
  }, [submissions, withdrawals]);

  // Header small figures
  const newThisWeek = useMemo(() => {
    const weekAgo = (nowMs || 0) - 7 * 86_400_000;
    return users.filter((u) => new Date(u.createdAt).getTime() >= weekAgo).length;
  }, [users, nowMs]);
  const totalCoinsHeld = useMemo(
    () => users.reduce((sum, u) => sum + Math.max(0, u.balance), 0),
    [users]
  );

  const tabCounts = useMemo(
    () => ({
      all: users.length,
      approved: users.filter((u) => u.status === "approved").length,
      pending: users.filter((u) => u.status === "pending").length,
      draft: users.filter((u) => u.status === "draft").length,
      blocked: users.filter((u) => u.status === "blocked").length,
    }),
    [users]
  );

  const filtered = useMemo(() => {
    const q = urlQ.trim().toLowerCase();
    const minJoinedMs =
      joinedFilter === "all" || !nowMs ? 0 : nowMs - Number(joinedFilter) * 86_400_000;

    const list = users.filter((u) => {
      if (statusTab !== "all" && u.status !== statusTab) return false;
      if (
        q &&
        !u.fullName.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.phone.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (minJoinedMs && new Date(u.createdAt).getTime() < minJoinedMs) return false;
      if (balanceFilter === "zero" && u.balance !== 0) return false;
      if (balanceFilter === "low" && (u.balance < 1 || u.balance > 99)) return false;
      if (balanceFilter === "high" && u.balance < 100) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      const aStats = statsByUser.get(a.id) ?? { completed: 0, pendingProofs: 0, pendingWd: 0 };
      const bStats = statsByUser.get(b.id) ?? { completed: 0, pendingProofs: 0, pendingWd: 0 };
      const delta =
        sortField === "joined"
          ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          : sortField === "completed"
            ? aStats.completed - bStats.completed
            : a.balance - b.balance;
      return sortDir === "asc" ? delta : -delta;
    });
  }, [users, urlQ, statusTab, joinedFilter, balanceFilter, sortField, sortDir, nowMs, statsByUser]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const visibleIds = visible.map((u) => u.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      updateUrl({ dir: sortDir === "asc" ? "desc" : "asc", page: "1" });
    } else {
      updateUrl({ sort: field, dir: "desc", page: "1" });
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />;
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-aegean" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-aegean" aria-hidden="true" />
    );
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Copied ${label}`);
    } catch {
      toast.error(`Could not copy ${label}`);
    }
  };

  const exportCsv = (rows: PublicProfile[], filename: string) => {
    if (rows.length === 0) {
      toast.error("No users to export.");
      return;
    }
    const headers = ["Name", "Email", "Phone", "Status", "Joined", "Completed", "Pending proofs", "Balance"];
    const body = rows.map((u) => {
      const st = statsByUser.get(u.id) ?? { completed: 0, pendingProofs: 0, pendingWd: 0 };
      return [
        u.fullName,
        u.email,
        u.phone,
        u.status,
        formatDate(u.createdAt),
        st.completed,
        st.pendingProofs,
        u.balance,
      ];
    });
    const csv = [headers, ...body].map((l) => l.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} users`);
  };

  // Safe actions
  const handleBulkUnblock = async () => {
    if (selectedIds.length === 0) return;
    setBusyId("bulk");
    const res = await bulkApproveUsersAction(selectedIds);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not unblock users");
      return;
    }
    toast.success(`Unblocked ${selectedIds.length} users`);
    setSelectedIds([]);
    await refetchData();
  };

  const handleConfirmBlock = async () => {
    if (!blockModal) return;
    if (blockReason.trim().length < 3) {
      toast.error("Please enter a reason (at least 3 characters).");
      return;
    }
    setBusyId("block");
    if (blockModal.mode === "bulk") {
      const res = await bulkBlockUsersAction({
        userIds: blockModal.userIds,
        reason: blockReason.trim(),
      });
      setBusyId(null);
      if (!res.success) {
        toast.error(res.error || "Could not block users");
        return;
      }
      toast.success(`Blocked ${blockModal.count} users`);
      setSelectedIds([]);
    } else {
      const res = await updateUserStatusAction({
        userId: blockModal.user.id,
        status: "blocked",
        reason: blockReason.trim(),
      });
      setBusyId(null);
      if (!res.success) {
        toast.error(res.error || "Could not block user");
        return;
      }
      toast.success(`Blocked ${blockModal.user.fullName}`);
    }
    setBlockModal(null);
    setBlockReason("");
    await refetchData();
  };

  const handleUnblockSingle = async (u: PublicProfile) => {
    setBusyId(u.id);
    const res = await updateUserStatusAction({ userId: u.id, status: "approved", reason: "" });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not unblock user");
      return;
    }
    toast.success(`Unblocked ${u.fullName}`);
    await refetchData();
  };

  const handleSaveEditStatus = async () => {
    if (!editUser) return;
    if (editStatus === "blocked" && editReason.trim().length < 3) {
      toast.error("A reason is required to block a user.");
      return;
    }
    setBusyId(editUser.id);
    const res = await updateUserStatusAction({
      userId: editUser.id,
      status: editStatus,
      reason: editReason.trim(),
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not update user status");
      return;
    }
    toast.success(`Updated status for ${editUser.fullName}`);
    setEditUser(null);
    await refetchData();
  };

  // Wallet live calculation
  const rawAmt = Math.floor(Math.abs(Number(adjustAmount)));
  const signedDelta = Number.isFinite(rawAmt) && rawAmt > 0 ? (walletMode === "add" ? rawAmt : -rawAmt) : 0;
  const currentBal = walletUser?.balance ?? 0;
  const afterBal = currentBal + signedDelta;
  const wouldBeNegative = afterBal < 0;
  const canSaveWallet =
    Boolean(walletUser) && signedDelta !== 0 && !wouldBeNegative && adjustNote.trim().length >= 3;

  const handleWalletSave = async () => {
    if (!walletUser || !canSaveWallet) return;
    setBusyId(walletUser.id);
    const res = await adjustWalletAction({
      userId: walletUser.id,
      amount: signedDelta,
      note: adjustNote.trim(),
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Wallet update failed.");
      return;
    }
    toast.success(`Wallet updated (${formatCoins(afterBal)} coins)`);
    setWalletUser(null);
    setAdjustAmount("");
    setAdjustNote("");
    await refetchData();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    if (deleteConfirmName.trim() !== deleteTarget.fullName.trim()) {
      toast.error("Type the user's exact name to confirm deletion.");
      return;
    }
    setDeleting(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        toast.error("Admin session expired.");
        return;
      }
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-delete-user`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ userId: deleteTarget.id }),
        }
      );
      const body = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !body.success) {
        toast.error(body.error || "Could not delete user.");
        return;
      }
      toast.success(`Deleted ${deleteTarget.fullName}`);
      setDeleteTarget(null);
      setDeleteConfirmName("");
      if (drawerUserId === deleteTarget.id) setDrawerUserId(null);
      await refetchData();
    } finally {
      setDeleting(false);
    }
  };

  const drawerUser = useMemo(
    () => users.find((u) => u.id === drawerUserId) ?? null,
    [users, drawerUserId]
  );
  const drawerSubs = useMemo(
    () => (drawerUserId ? submissions.filter((s) => s.userId === drawerUserId) : []),
    [submissions, drawerUserId]
  );
  const drawerTxns = useMemo(
    () => (drawerUserId ? transactions.filter((t) => t.userId === drawerUserId) : []),
    [transactions, drawerUserId]
  );
  const drawerWds = useMemo(
    () => (drawerUserId ? withdrawals.filter((w) => w.userId === drawerUserId) : []),
    [withdrawals, drawerUserId]
  );

  const hasFilters = urlQ !== "" || joinedFilter !== "all" || balanceFilter !== "all" || statusTab !== "all";

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* 1. Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Users
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Find members quickly, review activity, manage wallets and access safely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            className="min-h-[42px]"
            onClick={() => exportCsv(filtered, `vivid-users-${toLocalDateKey(new Date())}.csv`)}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button
            type="button"
            variant="cta"
            className="min-h-[42px]"
            onClick={() => setAddUserOpen(true)}
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add user
          </Button>
        </div>
      </div>

      {/* Small summary figures */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">Total users</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-ink">{users.length}</p>
        </div>
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">New this week</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-aegean">{newThisWeek}</p>
        </div>
        <div className="rounded-[12px] border border-border-subtle bg-surface px-4 py-3">
          <p className="text-[11px] font-medium text-muted-text">Total coins held</p>
          <p className="mt-0.5 text-[20px] font-bold tabular-nums text-terracotta">
            {formatCoins(totalCoinsHeld)}
          </p>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[10px] border border-error-text/25 bg-error-tint px-4 py-3 text-[13px] text-error-text"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            {loadError}
          </span>
          <Button type="button" variant="secondary" size="sm" isLoading={isRefreshing} onClick={() => void refetchData()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}

      {/* Main Card: Tabs + Toolbar + Table */}
      <Card className="overflow-hidden p-0">
        {/* Status tabs + Search/Filters */}
        <div className="space-y-3 border-b border-border-subtle p-4">
          <div
            role="tablist"
            aria-label="Filter users by status"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {(
              [
                { key: "all", label: "All", count: tabCounts.all, tip: "All non-admin user accounts" },
                { key: "approved", label: "Active", count: tabCounts.approved, tip: "Approved users who can log in and complete tasks" },
                { key: "pending", label: "In progress", count: tabCounts.pending, tip: "Pending admin approval — cannot access the portal yet" },
                { key: "draft", label: "Draft", count: tabCounts.draft, tip: "Saved by admin as a draft — login disabled until set to Active" },
                { key: "blocked", label: "Blocked", count: tabCounts.blocked, tip: "Blocked from logging in or accessing user data" },
              ] as const
            ).map((t) => {
              const active = statusTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  title={t.tip}
                  aria-selected={active}
                  onClick={() => updateUrl({ tab: t.key, page: "1" })}
                  className={cn(
                    "inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-[9px] px-3 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                    active ? "bg-aegean font-semibold text-white" : "bg-background text-muted-text hover:text-ink"
                  )}
                >
                  <span>{t.label}</span>
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-surface text-muted-text"
                    )}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 lg:max-w-[360px]">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-text"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name, email, or phone..."
                aria-label="Search users"
                className="h-10 pl-9 pr-9"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput("");
                    updateUrl({ q: null, page: "1" });
                  }}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-text hover:bg-background hover:text-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={joinedFilter}
                onChange={(e) => updateUrl({ joined: e.target.value, page: "1" })}
                aria-label="Filter by joined date"
                className="h-10 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none"
              >
                <option value="all">Joined: Any time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>

              <select
                value={balanceFilter}
                onChange={(e) => updateUrl({ balance: e.target.value, page: "1" })}
                aria-label="Filter by coin balance"
                className="h-10 rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px] font-medium text-ink focus:border-aegean focus:outline-none"
              >
                <option value="all">Balance: Any</option>
                <option value="zero">0 coins</option>
                <option value="low">1–99 coins</option>
                <option value="high">100+ coins</option>
              </select>

              {hasFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchInput("");
                    updateUrl({ tab: "all", q: null, joined: "all", balance: "all", page: "1" });
                  }}
                  className="text-aegean"
                >
                  Clear filters
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Bulk action bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-aegean-tint/50 px-4 py-2.5 text-[13px]">
            <span className="font-semibold text-ink">{selectedIds.length} selected</span>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  exportCsv(
                    users.filter((u) => selectedIds.includes(u.id)),
                    `vivid-selected-users-${toLocalDateKey(new Date())}.csv`
                  )
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={busyId === "bulk"}
                onClick={() => void handleBulkUnblock()}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Unblock
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setBlockModal({ mode: "bulk", userIds: selectedIds, count: selectedIds.length });
                  setBlockReason("");
                }}
              >
                <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                Block
              </Button>
            </div>
          </div>
        )}

        {/* Table (desktop) & Cards (mobile) */}
        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
            <Users className="h-8 w-8 text-muted-text" aria-hidden="true" />
            <p className="text-[15px] font-semibold text-ink">No users found</p>
            <p className="text-[13px] text-muted-text">
              Try adjusting your search or filter settings.
            </p>
            {hasFilters && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setSearchInput("");
                  updateUrl({ tab: "all", q: null, joined: "all", balance: "all", page: "1" });
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <thead className="sticky top-0 z-10 border-b border-border-subtle bg-background/95 text-[12px] text-muted-text">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all visible users"
                        checked={allVisibleSelected}
                        onChange={() =>
                          setSelectedIds(
                            allVisibleSelected
                              ? selectedIds.filter((id) => !visibleIds.includes(id))
                              : Array.from(new Set([...selectedIds, ...visibleIds]))
                          )
                        }
                        className="h-4 w-4 rounded border-border-subtle accent-aegean"
                      />
                    </th>
                    <th className="px-3 py-3 font-medium">User</th>
                    <th className="px-3 py-3 font-medium">Phone</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort("joined")}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        Joined {renderSortIcon("joined")}
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort("completed")}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        Completed {renderSortIcon("completed")}
                      </button>
                    </th>
                    <th className="px-3 py-3 text-right font-medium">Pending proofs</th>
                    <th className="px-3 py-3 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort("balance")}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        Balance {renderSortIcon("balance")}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {visible.map((u) => {
                    const st = statsByUser.get(u.id) ?? { completed: 0, pendingProofs: 0, pendingWd: 0 };
                    const isChecked = selectedIds.includes(u.id);
                    return (
                      <tr
                        key={u.id}
                        onClick={() => {
                          setDrawerUserId(u.id);
                          setDrawerTab("overview");
                        }}
                        className="cursor-pointer transition-colors hover:bg-background/70"
                      >
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select ${u.fullName}`}
                            checked={isChecked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                isChecked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                              )
                            }
                            className="h-4 w-4 rounded border-border-subtle accent-aegean"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-aegean-tint text-[11px] font-bold text-aegean">
                              {getInitials(u.fullName, u.email)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-ink">{u.fullName}</p>
                              <div className="flex items-center gap-1 text-[12px] text-muted-text">
                                <span className="truncate">{u.email}</span>
                                <button
                                  type="button"
                                  aria-label={`Copy email for ${u.fullName}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void copyText(u.email, "email");
                                  }}
                                  className="rounded p-0.5 text-muted-text hover:text-ink"
                                >
                                  <Copy className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted-text">
                          <span className="inline-flex items-center gap-1">
                            {u.phone || "—"}
                            {u.phone && (
                              <button
                                type="button"
                                aria-label={`Copy phone for ${u.fullName}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void copyText(u.phone, "phone");
                                }}
                                className="rounded p-0.5 text-muted-text hover:text-ink"
                              >
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              </button>
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <AccountStatusBadge status={u.status} />
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-muted-text">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">
                          {st.completed}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">
                          {st.pendingProofs > 0 ? (
                            <span className="font-semibold text-warning-text">{st.pendingProofs}</span>
                          ) : (
                            <span className="text-muted-text">0</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-bold tabular-nums text-ink">
                          {formatCoins(u.balance)}
                        </td>
                        <td
                          className="relative px-4 py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setWalletUser(u);
                                setWalletMode("add");
                                setAdjustAmount("");
                                setAdjustNote("");
                              }}
                            >
                              <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                              Wallet
                            </Button>

                            <button
                              type="button"
                              aria-label={`More actions for ${u.fullName}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(openMenuId === u.id ? null : u.id);
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-transparent text-muted-text hover:border-border-subtle hover:bg-surface hover:text-ink"
                            >
                              <MoreVertical className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>

                          {openMenuId === u.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-4 top-12 z-30 w-44 rounded-[10px] border border-border-subtle bg-surface p-1 text-left shadow-lg"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDrawerUserId(u.id);
                                  setDrawerTab("overview");
                                }}
                                className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                View profile
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditUser(u);
                                  setEditStatus(u.status);
                                  setEditReason(u.statusReason || "");
                                }}
                                className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                                Edit
                              </button>
                              {u.status === "blocked" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    void handleUnblockSingle(u);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-success-text hover:bg-success-tint"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Unblock
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setBlockModal({ mode: "single", user: u });
                                    setBlockReason("");
                                  }}
                                  className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] text-ink hover:bg-background"
                                >
                                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                                  Block
                                </button>
                              )}
                              <div className="my-1 border-t border-border-subtle" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeleteTarget(u);
                                  setDeleteConfirmName("");
                                }}
                                className="flex w-full items-center gap-2 rounded-[7px] px-2.5 py-2 text-[13px] font-medium text-error-text hover:bg-error-tint"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-border-subtle md:hidden">
              {visible.map((u) => (
                <div
                  key={u.id}
                  onClick={() => {
                    setDrawerUserId(u.id);
                    setDrawerTab("overview");
                  }}
                  className="flex items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-[14px] font-semibold text-ink">{u.fullName}</p>
                    <div className="flex items-center gap-2">
                      <AccountStatusBadge status={u.status} />
                      <span className="text-[12px] font-bold tabular-nums text-ink">
                        {formatCoins(u.balance)} coins
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setWalletUser(u);
                        setWalletMode("add");
                        setAdjustAmount("");
                        setAdjustNote("");
                      }}
                    >
                      Wallet
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${u.fullName}`}
                      onClick={() => {
                        setDeleteTarget(u);
                        setDeleteConfirmName("");
                      }}
                      className="text-error-text"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer / Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-4 py-3 text-[12px] text-muted-text">
              <span>
                Showing {visible.length} of {filtered.length} users
              </span>
              {totalPages > 1 && (
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  onPageChange={(p) => updateUrl({ page: String(p) })}
                />
              )}
            </div>
          </>
        )}
      </Card>

      {/* User Side Drawer */}
      <DialogPrimitive.Root open={Boolean(drawerUser)} onOpenChange={(o) => !o && setDrawerUserId(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[1px]" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col border-l border-border-subtle bg-surface shadow-xl focus:outline-none">
            {drawerUser && (
              <>
                <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <DialogPrimitive.Title className="truncate text-[18px] font-bold text-ink">
                        {drawerUser.fullName}
                      </DialogPrimitive.Title>
                      <AccountStatusBadge status={drawerUser.status} />
                    </div>
                    <DialogPrimitive.Description className="truncate text-[12px] text-muted-text">
                      {drawerUser.email} · Joined {formatDate(drawerUser.createdAt)}
                    </DialogPrimitive.Description>
                  </div>
                  <DialogPrimitive.Close
                    aria-label="Close drawer"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-muted-text hover:bg-background hover:text-ink"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </DialogPrimitive.Close>
                </div>

                {/* Drawer tabs */}
                <div className="flex gap-1 border-b border-border-subtle px-4 py-2 overflow-x-auto">
                  {(
                    [
                      { key: "overview", label: "Overview" },
                      { key: "tasks", label: `Tasks (${drawerSubs.length})` },
                      { key: "wallet", label: `Wallet (${drawerTxns.length})` },
                      { key: "withdrawals", label: `Withdrawals (${drawerWds.length})` },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setDrawerTab(t.key)}
                      className={cn(
                        "shrink-0 rounded-[7px] px-3 py-1.5 text-[12px] font-semibold",
                        drawerTab === t.key ? "bg-aegean text-white" : "text-muted-text hover:bg-background hover:text-ink"
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto px-5 py-4 text-[13px]">
                  {drawerTab === "overview" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-[10px] border border-border-subtle bg-background p-3">
                          <p className="text-[11px] text-muted-text">Coin balance</p>
                          <p className="mt-0.5 text-[18px] font-bold tabular-nums text-terracotta">
                            {formatCoins(drawerUser.balance)}
                          </p>
                        </div>
                        <div className="rounded-[10px] border border-border-subtle bg-background p-3">
                          <p className="text-[11px] text-muted-text">Completed tasks</p>
                          <p className="mt-0.5 text-[18px] font-bold tabular-nums text-ink">
                            {statsByUser.get(drawerUser.id)?.completed ?? 0}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-2 rounded-[10px] border border-border-subtle p-3.5">
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-text">Phone</span>
                          <span className="font-medium text-ink">{drawerUser.phone || "—"}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-text">UPI ID</span>
                          <span className="font-medium text-ink">{drawerUser.upiId || "Not added"}</span>
                        </div>
                        {drawerUser.statusReason && (
                          <div className="border-t border-border-subtle pt-2">
                            <span className="text-muted-text">Status reason: </span>
                            <span className="text-error-text">{drawerUser.statusReason}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {drawerTab === "tasks" && (
                    drawerSubs.length === 0 ? (
                      <p className="py-8 text-center text-muted-text">No task activity yet.</p>
                    ) : (
                      <ul className="divide-y divide-border-subtle">
                        {drawerSubs.map((s) => (
                          <li key={s.id} className="space-y-1 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-semibold text-ink">{s.taskTitle}</span>
                              <SubmissionStatusBadge status={s.status} />
                            </div>
                            <p className="text-[11px] text-muted-text">
                              {formatDateTime(s.reviewedAt || s.submittedAt || s.startedAt)} · {formatCoins(s.coinReward)} coins
                            </p>
                          </li>
                        ))}
                      </ul>
                    )
                  )}

                  {drawerTab === "wallet" && (
                    drawerTxns.length === 0 ? (
                      <p className="py-8 text-center text-muted-text">No wallet transactions yet.</p>
                    ) : (
                      <ul className="divide-y divide-border-subtle">
                        {drawerTxns.map((t) => (
                          <li key={t.id} className="flex items-center justify-between gap-2 py-2.5">
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink">{t.note}</p>
                              <p className="text-[11px] text-muted-text">
                                {formatTxnType(t.type)} · {formatDateTime(t.createdAt)}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 font-bold tabular-nums",
                                t.amount >= 0 ? "text-success-text" : "text-error-text"
                              )}
                            >
                              {t.amount >= 0 ? `+${formatCoins(t.amount)}` : formatCoins(t.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )
                  )}

                  {drawerTab === "withdrawals" && (
                    drawerWds.length === 0 ? (
                      <p className="py-8 text-center text-muted-text">No withdrawal requests yet.</p>
                    ) : (
                      <ul className="divide-y divide-border-subtle">
                        {drawerWds.map((w) => (
                          <li key={w.id} className="space-y-1 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold tabular-nums text-ink">{formatCoins(w.amount)} coins</span>
                              <Badge variant={w.status === "paid" ? "success" : w.status === "rejected" ? "error" : "primary"}>
                                {w.status}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-muted-text">
                              {w.upiId} · {formatDateTime(w.createdAt)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )
                  )}
                </div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Safe Wallet Adjustment Modal */}
      <Dialog open={Boolean(walletUser)} onOpenChange={(o) => !o && setWalletUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust wallet — {walletUser?.fullName}</DialogTitle>
            <DialogDescription>
              Balances cannot go below zero. All changes are recorded as wallet transactions.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setWalletMode("add")}
                className={cn(
                  "min-h-[38px] rounded-[8px] border text-[13px] font-semibold",
                  walletMode === "add"
                    ? "border-success bg-success-tint text-success-text"
                    : "border-border-subtle text-muted-text"
                )}
              >
                + Add coins
              </button>
              <button
                type="button"
                onClick={() => setWalletMode("deduct")}
                className={cn(
                  "min-h-[38px] rounded-[8px] border text-[13px] font-semibold",
                  walletMode === "deduct"
                    ? "border-error-text bg-error-tint text-error-text"
                    : "border-border-subtle text-muted-text"
                )}
              >
                − Deduct coins
              </button>
            </div>
            <div className="space-y-1">
              <Label htmlFor="wallet-amt">Amount</Label>
              <Input
                id="wallet-amt"
                type="number"
                min={1}
                step={1}
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                placeholder="e.g. 25"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="wallet-reason">Reason (required)</Label>
              <Textarea
                id="wallet-reason"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Explain this adjustment..."
              />
            </div>
            <div className="flex items-center justify-between rounded-[10px] border border-border-subtle bg-background px-3.5 py-2.5 text-[13px]">
              <span className="text-muted-text">
                Before: <strong className="text-ink">{formatCoins(currentBal)}</strong>
              </span>
              <span className={cn("font-bold", wouldBeNegative ? "text-error-text" : "text-ink")}>
                After: {formatCoins(afterBal)}
              </span>
            </div>
            {wouldBeNegative && (
              <p className="text-[12px] font-medium text-error-text">
                Cannot deduct more than the current balance.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setWalletUser(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!canSaveWallet || busyId === walletUser?.id}
              isLoading={busyId === walletUser?.id}
              onClick={() => void handleWalletSave()}
            >
              Save adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit status modal */}
      <Dialog open={Boolean(editUser)} onOpenChange={(o) => !o && setEditUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit status — {editUser?.fullName}</DialogTitle>
            <DialogDescription>Change account access level for this user.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="edit-status-select">Status</Label>
              <select
                id="edit-status-select"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                className="h-10 w-full rounded-[10px] border border-border-subtle bg-surface px-3 text-[13px]"
              >
                <option value="approved">Active</option>
                <option value="pending">In progress (awaiting approval)</option>
                <option value="draft">Draft</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="edit-status-reason">Reason (required when blocking)</Label>
              <Textarea
                id="edit-status-reason"
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder="Optional note or block reason..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEditUser(null)}>
              Cancel
            </Button>
            <Button variant="primary" isLoading={busyId === editUser?.id} onClick={() => void handleSaveEditStatus()}>
              Save status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Block confirmation */}
      <Dialog open={Boolean(blockModal)} onOpenChange={(o) => !o && setBlockModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {blockModal?.mode === "bulk"
                ? `Block ${blockModal.count} users`
                : `Block ${blockModal?.user.fullName}`}
            </DialogTitle>
            <DialogDescription>
              Blocked users cannot log in or access their portal until unblocked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="block-reason">Reason (required)</Label>
            <Textarea
              id="block-reason"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Explain why this account is being blocked..."
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBlockModal(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              isLoading={busyId === "block"}
              onClick={() => void handleConfirmBlock()}
            >
              Confirm block
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Safe Delete confirmation (requires typing exact full name) */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => {
          if (!o && !deleting) {
            setDeleteTarget(null);
            setDeleteConfirmName("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-error-text">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Delete user permanently
            </DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{deleteTarget?.fullName}</strong> and their data.
              Consider blocking the account instead if you want to keep history.
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && (
            <div className="space-y-3">
              <div className="rounded-[10px] border border-error-text/20 bg-error-tint px-3.5 py-2.5 text-[13px] text-error-text">
                <p>
                  Current balance: <strong>{formatCoins(deleteTarget.balance)} coins</strong>
                </p>
                <p>
                  Pending withdrawal requests:{" "}
                  <strong>{statsByUser.get(deleteTarget.id)?.pendingWd ?? 0}</strong>
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="del-confirm-name">
                  Type <strong>{deleteTarget.fullName}</strong> to confirm
                </Label>
                <Input
                  id="del-confirm-name"
                  value={deleteConfirmName}
                  onChange={(e) => setDeleteConfirmName(e.target.value)}
                  placeholder={deleteTarget.fullName}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            {deleteTarget && (
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => {
                  const u = deleteTarget;
                  setDeleteTarget(null);
                  setDeleteConfirmName("");
                  setBlockModal({ mode: "single", user: u });
                  setBlockReason("");
                }}
              >
                Block instead
              </Button>
            )}
            <Button
              variant="destructive"
              isLoading={deleting}
              disabled={
                deleting ||
                !deleteTarget ||
                deleteConfirmName.trim() !== deleteTarget.fullName.trim()
              }
              onClick={() => void handleConfirmDelete()}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddUserDrawer
        open={addUserOpen}
        onOpenChange={setAddUserOpen}
        onCreated={() => void refetchData()}
      />
    </div>
  );
}
