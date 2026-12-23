"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Coins, Copy, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { approveWithdrawalAction, rejectWithdrawalAction } from "@/app/actions/withdrawals";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCoins, formatDateTime } from "@/lib/utils";

export interface AdminWithdrawalItem {
  id: string;
  userName: string;
  userEmail: string;
  amount: number;
  upiId: string;
  status: "pending" | "paid" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export function WithdrawalsManager({ items }: { items: AdminWithdrawalItem[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"pending" | "paid" | "rejected" | "all">("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminWithdrawalItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const filtered = items.filter((i) => filter === "all" || i.status === filter);

  const handleMarkPaid = async (item: AdminWithdrawalItem) => {
    setBusyId(item.id);
    const res = await approveWithdrawalAction({ requestId: item.id });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not mark withdrawal as paid.");
      return;
    }
    toast.success(`Marked ${formatCoins(item.amount)} coins paid to ${item.userName}`);
    router.refresh();
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    const res = await rejectWithdrawalAction({
      requestId: rejectTarget.id,
      note: rejectReason,
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not reject withdrawal.");
      return;
    }
    toast.success("Withdrawal rejected");
    setRejectTarget(null);
    setRejectReason("");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Withdrawals"
        description="Review user payout requests, copy their UPI ID, and mark requests paid once transferred."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "pending", label: "Pending" },
            { key: "paid", label: "Paid" },
            { key: "rejected", label: "Rejected" },
            { key: "all", label: "All" },
          ] as const
        ).map((tab) => (
          <Button
            key={tab.key}
            size="sm"
            variant={filter === tab.key ? "primary" : "secondary"}
            onClick={() => setFilter(tab.key)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No withdrawal requests"
          description="There are no payout requests matching this filter right now."
          icon={<Wallet className="h-8 w-8" />}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <Card key={item.id} className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status === "paid" && (
                      <Badge variant="success">
                        <CheckCircle2 aria-hidden="true" />
                        Paid
                      </Badge>
                    )}
                    {item.status === "pending" && (
                      <Badge variant="primary">
                        <Clock aria-hidden="true" />
                        Pending
                      </Badge>
                    )}
                    {item.status === "rejected" && (
                      <Badge variant="error">
                        <XCircle aria-hidden="true" />
                        Rejected
                      </Badge>
                    )}
                    <Badge variant="accent">
                      <Coins aria-hidden="true" />
                      {formatCoins(item.amount)} coins
                    </Badge>
                    <span className="text-[12px] text-muted-text">
                      Requested {formatDateTime(item.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[16px] font-bold text-ink">{item.userName}</span>
                    <span className="text-[13px] text-muted-text">{item.userEmail}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(item.upiId);
                          toast.success(`Copied UPI ID: ${item.upiId}`);
                        } catch {
                          toast.error("Could not copy UPI ID");
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-[8px] border border-success/30 bg-success-tint px-2.5 py-1 text-[13px] font-semibold text-success hover:bg-success/15"
                    >
                      <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                      UPI: {item.upiId}
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {item.adminNote && (
                    <p className="text-[13px] text-muted-text">
                      Note: <span className="text-ink">{item.adminNote}</span>
                    </p>
                  )}
                </div>

                {item.status === "pending" && (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      variant="primary"
                      isLoading={busyId === item.id}
                      onClick={() => void handleMarkPaid(item)}
                    >
                      <CheckCircle2 aria-hidden="true" />
                      Mark paid
                    </Button>
                    <Button
                      variant="destructive"
                      className="border-error-text/30 text-error-text hover:bg-error-tint"
                      onClick={() => {
                        setRejectTarget(item);
                        setRejectReason("");
                      }}
                    >
                      <XCircle aria-hidden="true" />
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(rejectTarget)} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject withdrawal request</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting {rejectTarget?.userName}&apos;s request of{" "}
              {formatCoins(rejectTarget?.amount || 0)} coins. No coins will be deducted.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="wd-reject-reason">Reason (required)</Label>
            <Textarea
              id="wd-reject-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Invalid UPI ID or verification needed..."
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRejectTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="border-error-text/40 bg-error-text text-white hover:bg-error-text/90"
              isLoading={Boolean(busyId)}
              onClick={() => void handleReject()}
            >
              Confirm reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
