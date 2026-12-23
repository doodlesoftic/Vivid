"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  Coins,
  Download,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  X,
  XCircle,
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { PublicProfile } from "@/lib/auth";
import type { AccountStatus, SubmissionStatus, UserRole } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { cn, formatCoins, formatDate, formatDateTime } from "@/lib/utils";

const PAGE_SIZE = 10;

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

interface UsersManagerProps {
  initialUsers: PublicProfile[];
  initialTransactions: AdminUserTransaction[];
  initialSubmissions: AdminUserSubmission[];
  initialError?: string | null;
}

type StatusTab = "all" | "approved" | "pending" | "draft" | "blocked";
type SortField = "joined" | "balance";
type SortDir = "asc" | "desc";

function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

function getInitials(name: string, email: string): string {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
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
    default:
      return type.replace(/_/g, " ");
  }
}

export function UsersManager({
  initialUsers,
  initialTransactions,
  initialSubmissions,
  initialError = null,
}: UsersManagerProps) {
  const router = useRouter();
  const [users, setUsers] = useState<PublicProfile[]>(initialUsers);
  const [transactions, setTransactions] = useState<AdminUserTransaction[]>(initialTransactions);
  const [submissions, setSubmissions] = useState<AdminUserSubmission[]>(initialSubmissions);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [sortField, setSortField] = useState<SortField>("joined");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Side drawer state
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);
  const drawerUser = useMemo(
    () => users.find((u) => u.id === drawerUserId) ?? null,
    [users, drawerUserId]
  );

  // Confirmation modal for reject / block / bulk block
  const [reasonModal, setReasonModal] = useState<
    | { mode: "single"; user: PublicProfile; targetStatus: "rejected" | "blocked" }
    | { mode: "bulk"; userIds: string[]; count: number }
    | null
  >(null);
  const [reasonText, setReasonText] = useState("");

  // Wallet adjustment modal
  const [walletUser, setWalletUser] = useState<PublicProfile | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  // Add user drawer & delete user confirmation
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PublicProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const supabase = createClient();
      const [profilesRes, txnsRes, subsRes, tasksRes] = await Promise.all([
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
      ]);

      const err =
        profilesRes.error || txnsRes.error || subsRes.error || tasksRes.error;
      if (err) throw err;

      const balanceMap = new Map<string, number>();
      const nextTxns: AdminUserTransaction[] = (txnsRes.data ?? []).map((t) => {
        const amount = Number(t.amount || 0);
        balanceMap.set(t.user_id, (balanceMap.get(t.user_id) || 0) + amount);
        return {
          id: t.id,
          userId: t.user_id,
          amount,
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
      setLoadError(null);
      router.refresh();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load users.");
    } finally {
      setIsRefreshing(false);
    }
  }, [router]);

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
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      const matchesStatus = statusTab === "all" || u.status === statusTab;
      const matchesSearch =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

    return [...list].sort((a, b) => {
      const delta =
        sortField === "joined"
          ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          : a.balance - b.balance;
      return sortDir === "asc" ? delta : -delta;
    });
  }, [users, search, statusTab, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const visibleIds = visible.map((u) => u.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
    setPage(1);
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-muted-text/70" aria-hidden="true" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-aegean" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-aegean" aria-hidden="true" />
    );
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      toast.error("No users to export.");
      return;
    }
    const headers = ["Name", "Email", "Phone", "UPI ID", "Status", "Joined", "Coin balance"];
    const rows = filtered.map((u) => [
      u.fullName,
      u.email,
      u.phone,
      u.upiId || "",
      u.status,
      formatDate(u.createdAt),
      u.balance,
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `vivid-users-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} ${pluralize(filtered.length, "user")}`);
  };

  const handleApprove = async (userId: string, isUnblock = false) => {
    setBusyId(userId);
    const res = await updateUserStatusAction({ userId, status: "approved" });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not update user status.");
      return;
    }
    toast.success(isUnblock ? "User unblocked" : "User approved");
    setSelectedIds((prev) => prev.filter((id) => id !== userId));
    await refetchData();
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    setBusyId("bulk");
    const count = selectedIds.length;
    const res = await bulkApproveUsersAction(selectedIds);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Bulk approve failed.");
      return;
    }
    toast.success(`Approved ${count} ${pluralize(count, "user")}`);
    setSelectedIds([]);
    await refetchData();
  };

  const handleConfirmReason = async () => {
    if (!reasonModal) return;
    const trimmed = reasonText.trim();
    if (trimmed.length < 3) {
      toast.error("Please enter a reason (at least 3 characters).");
      return;
    }

    if (reasonModal.mode === "bulk") {
      setBusyId("bulk");
      const res = await bulkBlockUsersAction({
        userIds: reasonModal.userIds,
        reason: trimmed,
      });
      setBusyId(null);
      if (!res.success) {
        toast.error(res.error || "Bulk block failed.");
        return;
      }
      toast.success(
        `Blocked ${reasonModal.count} ${pluralize(reasonModal.count, "user")}`
      );
      setSelectedIds([]);
      setReasonModal(null);
      setReasonText("");
      await refetchData();
      return;
    }

    setBusyId(reasonModal.user.id);
    const res = await updateUserStatusAction({
      userId: reasonModal.user.id,
      status: reasonModal.targetStatus,
      reason: trimmed,
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Action failed.");
      return;
    }
    toast.success(
      reasonModal.targetStatus === "rejected"
        ? `${reasonModal.user.fullName} rejected`
        : `${reasonModal.user.fullName} blocked`
    );
    setSelectedIds((prev) => prev.filter((id) => id !== reasonModal.user.id));
    setReasonModal(null);
    setReasonText("");
    await refetchData();
  };

  // Wallet live preview calculations
  const parsedAmount = adjustAmount.trim() === "" ? NaN : Number(adjustAmount);
  const currentBalance = walletUser?.balance ?? 0;
  const isValidAmount = Number.isInteger(parsedAmount) && parsedAmount !== 0;
  const projectedBalance = isValidAmount ? currentBalance + parsedAmount : currentBalance;
  const wouldBeNegative = isValidAmount && projectedBalance < 0;
  const canSaveWallet =
    Boolean(walletUser) &&
    isValidAmount &&
    !wouldBeNegative &&
    adjustNote.trim().length >= 3;

  const handleWalletAdjust = async () => {
    if (!walletUser) return;
    if (!isValidAmount) {
      toast.error("Enter a non-zero whole number amount.");
      return;
    }
    if (wouldBeNegative) {
      toast.error("Wallet balance cannot go below zero.");
      return;
    }
    if (adjustNote.trim().length < 3) {
      toast.error("Please enter a reason (at least 3 characters).");
      return;
    }

    setBusyId(walletUser.id);
    const res = await adjustWalletAction({
      userId: walletUser.id,
      amount: parsedAmount,
      note: adjustNote.trim(),
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Wallet update failed.");
      return;
    }
    toast.success(
      `Wallet updated for ${walletUser.fullName} (new balance: ${formatCoins(projectedBalance)} coins)`
    );
    setWalletUser(null);
    setAdjustAmount("");
    setAdjustNote("");
    await refetchData();
  };

  const drawerSubmissions = useMemo(
    () => (drawerUserId ? submissions.filter((s) => s.userId === drawerUserId) : []),
    [submissions, drawerUserId]
  );

  const drawerTransactions = useMemo(
    () => (drawerUserId ? transactions.filter((t) => t.userId === drawerUserId) : []),
    [transactions, drawerUserId]
  );

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        toast.error("Admin session expired. Please sign in again.");
        return;
      }

      const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/admin-delete-user`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userId: deleteTarget.id }),
      });

      const body = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !body.success) {
        toast.error(body.error || "Could not delete user.");
        return;
      }

      toast.success(`${deleteTarget.fullName} deleted permanently`);
      if (drawerUserId === deleteTarget.id) setDrawerUserId(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      setDeleteTarget(null);
      await refetchData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete user.");
    } finally {
      setDeleting(false);
    }
  };

  const TABS: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: "all", label: "All", count: tabCounts.all },
    { key: "approved", label: "Active", count: tabCounts.approved },
    { key: "pending", label: "In progress", count: tabCounts.pending },
    { key: "draft", label: "Draft", count: tabCounts.draft },
    { key: "blocked", label: "Blocked", count: tabCounts.blocked },
  ];

  const renderUserActions = (u: PublicProfile, compact = false) => {
    const btnClass = compact ? "flex-1 justify-center" : "";
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-1.5",
          compact ? "w-full" : "justify-end"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {u.status === "pending" && (
          <>
            <Button
              size="sm"
              variant="primary"
              className={btnClass}
              isLoading={busyId === u.id}
              onClick={() => void handleApprove(u.id, false)}
            >
              <CheckCircle2 aria-hidden="true" />
              Approve
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className={cn("border-error-text/30 text-error-text hover:bg-error-tint", btnClass)}
              onClick={() => {
                setReasonModal({ mode: "single", user: u, targetStatus: "rejected" });
                setReasonText("");
              }}
            >
              <XCircle aria-hidden="true" />
              Reject
            </Button>
          </>
        )}

        {u.status === "approved" && (
          <>
            <Button
              size="sm"
              variant="secondary"
              className={btnClass}
              onClick={() => {
                setWalletUser(u);
                setAdjustAmount("");
                setAdjustNote("");
              }}
            >
              <Coins aria-hidden="true" />
              Wallet
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className={cn("border-error-text/30 text-error-text hover:bg-error-tint", btnClass)}
              onClick={() => {
                setReasonModal({ mode: "single", user: u, targetStatus: "blocked" });
                setReasonText("");
              }}
            >
              <Ban aria-hidden="true" />
              Block
            </Button>
          </>
        )}

        {u.status === "blocked" && (
          <>
            <Button
              size="sm"
              variant="secondary"
              className={btnClass}
              onClick={() => {
                setWalletUser(u);
                setAdjustAmount("");
                setAdjustNote("");
              }}
            >
              <Coins aria-hidden="true" />
              Wallet
            </Button>
            <Button
              size="sm"
              variant="primary"
              className={btnClass}
              isLoading={busyId === u.id}
              onClick={() => void handleApprove(u.id, true)}
            >
              <UserCheck aria-hidden="true" />
              Unblock
            </Button>
          </>
        )}

        {u.status === "draft" && (
          <Button
            size="sm"
            variant="primary"
            className={btnClass}
            isLoading={busyId === u.id}
            onClick={() => void handleApprove(u.id, false)}
          >
            <CheckCircle2 aria-hidden="true" />
            Activate
          </Button>
        )}

        {u.status === "rejected" && (
          <Button
            size="sm"
            variant="primary"
            className={btnClass}
            isLoading={busyId === u.id}
            onClick={() => void handleApprove(u.id, false)}
          >
            <CheckCircle2 aria-hidden="true" />
            Activate
          </Button>
        )}

        <Button
          size="sm"
          variant="destructive"
          className={cn("border-error-text/30 text-error-text hover:bg-error-tint", btnClass)}
          onClick={() => setDeleteTarget(u)}
        >
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Title row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Users
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Approve new members, review profiles, adjust wallets, and manage access.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportCsv}
            className="h-10 rounded-[10px]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button
            type="button"
            variant="cta"
            onClick={() => setAddUserOpen(true)}
            className="h-10 rounded-[10px]"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add user
          </Button>
        </div>
      </div>

      {/* Single main card: status tabs, search, bulk action bar, table/cards, footer */}
      <Card className="overflow-hidden p-0">
        {/* Toolbar: Tabs + Search */}
        <div className="flex flex-col gap-4 border-b border-border-subtle p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Filter users by status"
            className="flex flex-wrap items-center gap-1.5"
          >
            {TABS.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    setStatusTab(tab.key);
                    setPage(1);
                    setSelectedIds([]);
                  }}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-[8px] px-3 py-1.5 text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                    active
                      ? "bg-aegean text-white font-semibold"
                      : "bg-background text-muted-text hover:bg-linen-subtle hover:text-ink"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                      active ? "bg-white/20 text-white" : "bg-linen-subtle text-muted-text"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-[300px]">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-text"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or phone..."
              className="h-10 rounded-[10px] pl-9 text-[14px]"
              aria-label="Search users"
            />
          </div>
        </div>

        {/* Bulk action bar (shown ONLY when rows are selected) */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-aegean/25 bg-aegean-tint px-4 py-2.5 sm:px-5">
            <p className="text-[13px] font-semibold text-ink tabular-nums">
              {selectedIds.length} {pluralize(selectedIds.length, "user")} selected
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                isLoading={busyId === "bulk"}
                onClick={() => void handleBulkApprove()}
              >
                <UserCheck aria-hidden="true" />
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                className="border-error-text/30 bg-surface text-error-text hover:bg-error-tint"
                disabled={busyId === "bulk"}
                onClick={() => {
                  setReasonModal({
                    mode: "bulk",
                    userIds: selectedIds,
                    count: selectedIds.length,
                  });
                  setReasonText("");
                }}
              >
                <Ban aria-hidden="true" />
                Block
              </Button>
            </div>
          </div>
        )}

        {/* Content: Error / Skeleton / Empty / Table & Mobile Cards */}
        {loadError ? (
          <div className="p-5">
            <div
              role="alert"
              className="flex flex-col items-start justify-between gap-3 rounded-[10px] border border-error-text/25 bg-error-tint p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-2.5 text-[14px] text-error-text">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{loadError}</span>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                isLoading={isRefreshing}
                onClick={() => void refetchData()}
                className="border-error-text/30 text-error-text hover:bg-white"
              >
                {!isRefreshing && <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                Try again
              </Button>
            </div>
          </div>
        ) : isRefreshing && users.length === 0 ? (
          <div className="space-y-3 p-5">
            <Skeleton className="h-12 w-full rounded-[8px]" />
            <Skeleton className="h-14 w-full rounded-[8px]" />
            <Skeleton className="h-14 w-full rounded-[8px]" />
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <p className="text-[16px] font-semibold text-ink">No users found</p>
            <p className="mt-1 text-[14px] text-muted-text">
              Try a different search term or switch status tabs.
            </p>
            {(search.trim() !== "" || statusTab !== "all") && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearch("");
                  setStatusTab("all");
                  setPage(1);
                }}
              >
                Clear search
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop / Tablet Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[14px]">
                <thead className="border-b border-border-subtle bg-background text-[13px] font-medium text-muted-text">
                  <tr>
                    <th className="w-11 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAllVisible}
                        aria-label="Select all visible users"
                        className="h-4 w-4 rounded accent-aegean"
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Phone</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort("joined")}
                        className="inline-flex items-center gap-1 rounded-[4px] font-medium text-muted-text hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                      >
                        Joined
                        {renderSortIcon("joined")}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort("balance")}
                        className="inline-flex items-center justify-end gap-1 rounded-[4px] font-medium text-muted-text hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                      >
                        Coin balance
                        {renderSortIcon("balance")}
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {visible.map((u) => {
                    const checked = selectedIds.includes(u.id);
                    return (
                      <tr
                        key={u.id}
                        onClick={() => setDrawerUserId(u.id)}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-background/80",
                          checked && "bg-aegean-tint/40"
                        )}
                      >
                        <td
                          className="px-4 py-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== u.id)
                                  : [...prev, u.id]
                              )
                            }
                            aria-label={`Select ${u.fullName}`}
                            className="h-4 w-4 rounded accent-aegean"
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              aria-hidden="true"
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aegean-tint text-[12px] font-bold text-aegean"
                            >
                              {getInitials(u.fullName, u.email)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-ink">{u.fullName}</p>
                              <p className="truncate text-[13px] text-muted-text">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-ink tabular-nums whitespace-nowrap">
                          {u.phone || "—"}
                        </td>
                        <td className="px-4 py-3.5">
                          <AccountStatusBadge status={u.status} />
                        </td>
                        <td className="px-4 py-3.5 text-muted-text whitespace-nowrap">
                          {formatDate(u.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums whitespace-nowrap">
                          {formatCoins(u.balance)}
                        </td>
                        <td className="px-4 py-3.5">{renderUserActions(u)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-border-subtle md:hidden">
              {visible.map((u) => {
                const checked = selectedIds.includes(u.id);
                return (
                  <div
                    key={u.id}
                    onClick={() => setDrawerUserId(u.id)}
                    className={cn(
                      "cursor-pointer space-y-3 p-4 transition-colors",
                      checked && "bg-aegean-tint/40"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              checked
                                ? prev.filter((id) => id !== u.id)
                                : [...prev, u.id]
                            )
                          }
                          aria-label={`Select ${u.fullName}`}
                          className="h-4 w-4 rounded accent-aegean"
                        />
                      </div>
                      <span
                        aria-hidden="true"
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-aegean-tint text-[12px] font-bold text-aegean"
                      >
                        {getInitials(u.fullName, u.email)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="truncate font-semibold text-ink">{u.fullName}</p>
                          <AccountStatusBadge status={u.status} />
                        </div>
                        <p className="truncate text-[13px] text-muted-text">{u.email}</p>
                      </div>
                    </div>

                    <dl className="grid grid-cols-3 gap-2 pl-7 text-[12px]">
                      <div>
                        <dt className="text-muted-text">Phone</dt>
                        <dd className="truncate font-medium text-ink tabular-nums">
                          {u.phone || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-text">Joined</dt>
                        <dd className="font-medium text-ink">{formatDate(u.createdAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-text">Coins</dt>
                        <dd className="font-semibold text-aegean tabular-nums">
                          {formatCoins(u.balance)}
                        </dd>
                      </div>
                    </dl>

                    <div className="pl-7">{renderUserActions(u, true)}</div>
                  </div>
                );
              })}
            </div>

            {/* Footer: Count + Pagination (hidden when only 1 page) */}
            <div className="border-t border-border-subtle px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13px] text-muted-text tabular-nums">
                  Showing{" "}
                  <span className="font-semibold text-ink">{visible.length}</span> of{" "}
                  <span className="font-semibold text-ink">{filtered.length}</span>{" "}
                  {pluralize(filtered.length, "user")}
                </p>
                {totalPages > 1 && (
                  <Pagination
                    page={safePage}
                    totalPages={totalPages}
                    onPageChange={setPage}
                    className="pt-0"
                  />
                )}
              </div>
            </div>
          </>
        )}
      </Card>

      {/* User Detail Side Drawer */}
      <DialogPrimitive.Root
        open={Boolean(drawerUser)}
        onOpenChange={(open) => !open && setDrawerUserId(null)}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col bg-surface text-ink shadow-lifted focus:outline-none">
            {drawerUser && (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-border-subtle p-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-aegean-tint text-[14px] font-bold text-aegean"
                    >
                      {getInitials(drawerUser.fullName, drawerUser.email)}
                    </span>
                    <div className="min-w-0">
                      <DialogPrimitive.Title className="truncate text-[18px] font-bold text-ink">
                        {drawerUser.fullName}
                      </DialogPrimitive.Title>
                      <DialogPrimitive.Description className="mt-0.5 flex items-center gap-2">
                        <AccountStatusBadge status={drawerUser.status} />
                      </DialogPrimitive.Description>
                    </div>
                  </div>
                  <DialogPrimitive.Close
                    aria-label="Close user details"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] text-muted-text hover:bg-linen-subtle hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </DialogPrimitive.Close>
                </div>

                <div className="flex-1 space-y-6 overflow-y-auto p-5">
                  {/* Profile details */}
                  <section className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-muted-text">Profile</h3>
                    <div className="space-y-2.5 rounded-[12px] border border-border-subtle bg-background p-4 text-[14px]">
                      <div className="flex items-center gap-2.5 text-ink">
                        <Mail className="h-4 w-4 shrink-0 text-muted-text" aria-hidden="true" />
                        <span className="truncate">{drawerUser.email}</span>
                      </div>
                      <div className="flex items-center gap-2.5 text-ink">
                        <Phone className="h-4 w-4 shrink-0 text-muted-text" aria-hidden="true" />
                        <span className="tabular-nums">{drawerUser.phone || "—"}</span>
                      </div>
                      <div className="flex items-center justify-between border-t border-border-subtle pt-2.5">
                        <span className="text-muted-text">UPI ID</span>
                        <span className="font-semibold text-ink">
                          {drawerUser.upiId || "Not added"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-text">Joined</span>
                        <span className="font-medium text-ink">
                          {formatDate(drawerUser.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-text">Coin balance</span>
                        <span className="font-bold text-aegean tabular-nums">
                          {formatCoins(drawerUser.balance)}{" "}
                          {pluralize(drawerUser.balance, "coin")}
                        </span>
                      </div>
                      {drawerUser.statusReason && (
                        <div className="rounded-[8px] border border-error-text/20 bg-error-tint px-3 py-2 text-[13px] text-error-text">
                          <span className="font-semibold">Reason:</span>{" "}
                          {drawerUser.statusReason}
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Task history */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-muted-text">
                        Task history
                      </h3>
                      <span className="text-[12px] text-muted-text tabular-nums">
                        {drawerSubmissions.length}
                      </span>
                    </div>
                    {drawerSubmissions.length === 0 ? (
                      <p className="rounded-[12px] border border-dashed border-border-subtle py-5 text-center text-[13px] text-muted-text">
                        No task activity yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
                        {drawerSubmissions.map((sub) => (
                          <li key={sub.id} className="space-y-1 p-3.5 text-[13px]">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-medium text-ink">{sub.taskTitle}</p>
                              <SubmissionStatusBadge status={sub.status} />
                            </div>
                            <p className="text-[12px] text-muted-text">
                              Started {formatDateTime(sub.startedAt)}
                              {sub.status === "completed" &&
                                ` · ${formatCoins(sub.coinReward)} ${pluralize(
                                  sub.coinReward,
                                  "coin"
                                )}`}
                            </p>
                            {sub.rejectReason && (
                              <p className="text-[12px] text-error-text">
                                {sub.rejectReason}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Wallet transactions */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[13px] font-semibold text-muted-text">
                        Wallet transactions
                      </h3>
                      <span className="text-[12px] text-muted-text tabular-nums">
                        {drawerTransactions.length}
                      </span>
                    </div>
                    {drawerTransactions.length === 0 ? (
                      <p className="rounded-[12px] border border-dashed border-border-subtle py-5 text-center text-[13px] text-muted-text">
                        No wallet transactions yet.
                      </p>
                    ) : (
                      <ul className="divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
                        {drawerTransactions.map((txn) => (
                          <li
                            key={txn.id}
                            className="flex items-start justify-between gap-3 p-3.5 text-[13px]"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-ink">
                                {formatTxnType(txn.type)}
                              </p>
                              <p className="truncate text-[12px] text-muted-text">
                                {txn.note}
                              </p>
                              <p className="text-[11px] text-muted-text">
                                {formatDateTime(txn.createdAt)}
                              </p>
                            </div>
                            <span
                              className={cn(
                                "shrink-0 font-semibold tabular-nums",
                                txn.amount >= 0 ? "text-success" : "text-error-text"
                              )}
                            >
                              {txn.amount >= 0 ? "+" : ""}
                              {formatCoins(txn.amount)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>

                <div className="border-t border-border-subtle bg-background p-4">
                  {renderUserActions(drawerUser, true)}
                </div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Reject / Block / Bulk Block Confirmation Dialog */}
      <Dialog
        open={Boolean(reasonModal)}
        onOpenChange={(open) => !open && setReasonModal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reasonModal?.mode === "bulk"
                ? `Block ${reasonModal.count} ${pluralize(reasonModal.count, "user")}?`
                : reasonModal?.targetStatus === "rejected"
                  ? `Reject ${reasonModal.user.fullName}?`
                  : `Block ${reasonModal?.user.fullName}?`}
            </DialogTitle>
            <DialogDescription>
              {reasonModal?.mode === "bulk"
                ? `Provide a reason before blocking ${reasonModal.count} selected ${pluralize(
                    reasonModal.count,
                    "user"
                  )}.`
                : `Confirm this action for ${reasonModal?.user.fullName} and provide a reason.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="status-reason">Reason (required)</Label>
            <Textarea
              id="status-reason"
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Write a clear reason..."
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setReasonModal(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="border-error-text/40 bg-error-text text-white hover:bg-error-text/90"
              isLoading={Boolean(busyId)}
              onClick={() => void handleConfirmReason()}
            >
              {reasonModal?.mode === "bulk"
                ? "Confirm block"
                : reasonModal?.targetStatus === "rejected"
                  ? "Confirm reject"
                  : "Confirm block"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Wallet Adjustment Dialog */}
      <Dialog
        open={Boolean(walletUser)}
        onOpenChange={(open) => !open && setWalletUser(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust wallet · {walletUser?.fullName}</DialogTitle>
            <DialogDescription>
              Current balance:{" "}
              <span className="font-semibold text-ink tabular-nums">
                {formatCoins(currentBalance)} {pluralize(currentBalance, "coin")}
              </span>
              . Use a negative whole number to deduct.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="adjust-amount">Coin amount (e.g. 25 or -10)</Label>
              <Input
                id="adjust-amount"
                type="number"
                step="1"
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                placeholder="25"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adjust-note">Reason (required)</Label>
              <Textarea
                id="adjust-note"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Bonus reward or correction note..."
              />
            </div>

            <div
              className={cn(
                "flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-[14px]",
                wouldBeNegative
                  ? "border-error-text/30 bg-error-tint text-error-text"
                  : "border-border-subtle bg-background text-ink"
              )}
            >
              <span>New balance</span>
              <span className="font-bold tabular-nums">
                {formatCoins(projectedBalance)} {pluralize(projectedBalance, "coin")}
              </span>
            </div>
            {wouldBeNegative && (
              <p className="text-[13px] text-error-text">
                Balance cannot go below zero. Enter a smaller deduction.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setWalletUser(null)}>
              Cancel
            </Button>
            <Button
              variant="cta"
              disabled={!canSaveWallet}
              isLoading={Boolean(busyId)}
              onClick={() => void handleWalletAdjust()}
            >
              Save adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Add User Right-Side Drawer */}
      <AddUserDrawer
        open={addUserOpen}
        onOpenChange={setAddUserOpen}
        onCreated={refetchData}
      />

      {/* Permanent Delete User Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.fullName}?</DialogTitle>
            <DialogDescription>
              This permanently removes <strong>{deleteTarget?.fullName}</strong> (
              {deleteTarget?.email}) along with their login, submissions, and wallet history.
              This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="border-error-text/40 bg-error-text text-white hover:bg-error-text/90"
              isLoading={deleting}
              onClick={() => void handleConfirmDeleteUser()}
            >
              <Trash2 aria-hidden="true" />
              Yes, delete user
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
