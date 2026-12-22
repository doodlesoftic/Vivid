"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, CheckCircle2, Coins, Search, UserCheck, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  adjustWalletAction,
  bulkApproveUsersAction,
  updateUserStatusAction,
} from "@/app/actions/admin";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Pagination } from "@/components/shared/pagination";
import { AccountStatusBadge } from "@/components/shared/status-badge";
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
import type { AccountStatus } from "@/lib/constants";
import type { PublicProfile } from "@/lib/auth";
import { formatCoins, formatDate } from "@/lib/utils";

const PAGE_SIZE = 8;

export function UsersManager({ users }: { users: PublicProfile[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<AccountStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reason modal state for reject / block
  const [reasonModal, setReasonModal] = useState<{
    user: PublicProfile;
    targetStatus: "rejected" | "blocked";
  } | null>(null);
  const [reasonText, setReasonText] = useState("");

  // Wallet adjustment modal
  const [walletUser, setWalletUser] = useState<PublicProfile | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchesStatus = statusFilter === "all" || u.status === statusFilter;
      const matchesSearch =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [users, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleApprove = async (userId: string) => {
    setBusyId(userId);
    const res = await updateUserStatusAction({ userId, status: "approved" });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not approve user");
      return;
    }
    toast.success("User approved");
    router.refresh();
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    setBusyId("bulk");
    const res = await bulkApproveUsersAction(selectedIds);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Bulk approve failed");
      return;
    }
    toast.success(`Approved ${selectedIds.length} selected user(s)`);
    setSelectedIds([]);
    router.refresh();
  };

  const handleConfirmReason = async () => {
    if (!reasonModal) return;
    setBusyId(reasonModal.user.id);
    const res = await updateUserStatusAction({
      userId: reasonModal.user.id,
      status: reasonModal.targetStatus,
      reason: reasonText,
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Action failed");
      return;
    }
    toast.success(
      reasonModal.targetStatus === "rejected" ? "User rejected" : "User blocked"
    );
    setReasonModal(null);
    setReasonText("");
    router.refresh();
  };

  const handleWalletAdjust = async () => {
    if (!walletUser) return;
    setBusyId(walletUser.id);
    const res = await adjustWalletAction({
      userId: walletUser.id,
      amount: Number(adjustAmount),
      note: adjustNote,
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Wallet update failed");
      return;
    }
    toast.success("Wallet adjusted");
    setWalletUser(null);
    setAdjustAmount("");
    setAdjustNote("");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Approve new members, view user data, adjust wallets, or manage access."
        actions={
          selectedIds.length > 0 ? (
            <Button
              variant="primary"
              onClick={handleBulkApprove}
              isLoading={busyId === "bulk"}
            >
              <UserCheck aria-hidden="true" />
              Approve selected ({selectedIds.length})
            </Button>
          ) : null
        }
      />

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-text"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or phone..."
              className="pl-10"
              aria-label="Search users"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as AccountStatus | "all");
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-11 rounded-[10px] border border-border-subtle bg-surface px-3.5 text-[14px] text-ink focus-visible:border-aegean focus-visible:outline-2 focus-visible:outline-aegean/30"
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </Card>

      {visible.length === 0 ? (
        <EmptyState
          title="No matching users"
          description="Try clearing your search or status filter."
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead className="border-b border-border-subtle bg-linen-subtle/50 text-[12px] font-bold uppercase tracking-wide text-muted-text">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Balance</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {visible.map((u) => {
                  const checked = selectedIds.includes(u.id);
                  return (
                    <tr key={u.id} className="hover:bg-linen-subtle/25">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              checked ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                            )
                          }
                          aria-label={`Select ${u.fullName}`}
                          className="h-4 w-4 accent-aegean"
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-ink">{u.fullName}</p>
                        <p className="text-[13px] text-muted-text">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-ink tabular-nums">{u.phone}</td>
                      <td className="px-4 py-3.5">
                        <AccountStatusBadge status={u.status} />
                      </td>
                      <td className="px-4 py-3.5 text-muted-text">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3.5 text-right font-bold text-ink tabular-nums">
                        {formatCoins(u.balance)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {u.status !== "approved" && (
                            <Button
                              size="sm"
                              variant="primary"
                              isLoading={busyId === u.id}
                              onClick={() => handleApprove(u.id)}
                            >
                              <CheckCircle2 aria-hidden="true" />
                              {u.status === "blocked" ? "Unblock" : "Approve"}
                            </Button>
                          )}
                          {u.status === "pending" && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                setReasonModal({ user: u, targetStatus: "rejected" });
                                setReasonText("");
                              }}
                            >
                              <XCircle aria-hidden="true" />
                              Reject
                            </Button>
                          )}
                          {u.status === "approved" && (
                            <>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setWalletUser(u)}
                              >
                                <Coins aria-hidden="true" />
                                Wallet
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => {
                                  setReasonModal({ user: u, targetStatus: "blocked" });
                                  setReasonText("");
                                }}
                              >
                                <Ban aria-hidden="true" />
                                Block
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border-subtle px-5 pb-4">
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
              onPageChange={setPage}
            />
          </div>
        </Card>
      )}

      {/* Reject / Block Reason Dialog */}
      <Dialog open={!!reasonModal} onOpenChange={(open) => !open && setReasonModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reasonModal?.targetStatus === "rejected" ? "Reject user" : "Block user"}
            </DialogTitle>
            <DialogDescription>
              Provide a reason for {reasonModal?.user.fullName}. This is enforced on the server.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="status-reason">Reason</Label>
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
              isLoading={!!busyId}
              onClick={handleConfirmReason}
            >
              Confirm {reasonModal?.targetStatus === "rejected" ? "reject" : "block"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Wallet Adjustment Dialog */}
      <Dialog open={!!walletUser} onOpenChange={(open) => !open && setWalletUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust wallet · {walletUser?.fullName}</DialogTitle>
            <DialogDescription>
              Current balance: {formatCoins(walletUser?.balance ?? 0)} coins. Use a negative number
              to deduct (balance cannot go below zero).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="adjust-amount">Coin amount (e.g. 25 or -10)</Label>
              <Input
                id="adjust-amount"
                type="number"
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
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setWalletUser(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              isLoading={!!busyId}
              onClick={handleWalletAdjust}
            >
              Save adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
