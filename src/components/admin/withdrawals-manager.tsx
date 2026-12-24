"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Clock, Coins, Copy, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  acceptWithdrawalAction,
  approveWithdrawalAction,
  rejectWithdrawalAction,
} from "@/app/actions/withdrawals";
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
  status: "pending" | "accepted" | "paid" | "rejected";
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export function WithdrawalsManager({ items }: { items: AdminWithdrawalItem[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"pending" | "accepted" | "paid" | "rejected" | "all">(
    "pending"
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminWithdrawalItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const filtered = items.filter((i) => filter === "all" || i.status === filter);

  const handleAccept = async (item: AdminWithdrawalItem) => {
    setBusyId(item.id);
    const res = await acceptWithdrawalAction({ requestId: item.id });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not accept withdrawal.");
      return;
    }
    toast.success(`Accepted ${item.userName}'s request for ${formatCoins(item.amount)} coins`);
    router.refresh();
  };

  const handleMarkPaid = async (item: AdminWithdrawalItem) => {
    setBusyId(item.id);
    const res = await approveWithdrawalAction({ requestId: item.id });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Could not mark withdrawal as paid.");
      return;
    }
    toast.success(`Marked ${formatCoins(item.amount)} coins paid to ${item.userName}'s UPI`);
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
    toast.success(
      `Rejected and refunded ${formatCoins(rejectTarget.amount)} coins back to ${rejectTarget.userName}`
    );
    setRejectTarget(null);
    setRejectReason("");
    router.refresh();
  };

  const countFor = (key: typeof filter) =>
    key === "all" ? items.length : items.filter((i) => i.status === key).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Withdrawals"
        description="Requested coins are already deducted from the user's wallet. Accept, mark paid after transferring to UPI, or reject to refund all coins back."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "pending", label: "Pending" },
            { key: "accepted", label: "Accepted" },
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
            {tab.label} ({countFor(tab.key)})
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
                    {item.status === "accepted" && (
                      <Badge className="border border-blue-200 bg-blue-50 font-semibold text-blue-700">
                        <Check aria-hidden="true" />
                        Accepted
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
                        Rejected (refunded)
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

                {(item.status === "pending" || item.status === "accepted") && (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {item.status === "pending" && (
                      <Button
                        variant="secondary"
                        isLoading={busyId === item.id}
                        onClick={() => void handleAccept(item)}
                      >
                        <Check aria-hidden="true" />
                        Accept
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      isLoading={busyId === item.id}
                      onClick={() => void handleMarkPaid(item)}
                    >
                      <CheckCircle2 aria-hidden="true" />
                      Paid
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
            <DialogTitle>Reject &amp; refund withdrawal</DialogTitle>
            <DialogDescription>
              Rejecting {rejectTarget?.userName}&apos;s request will automatically credit back{" "}
              <strong>{formatCoins(rejectTarget?.amount || 0)} coins</strong> to their wallet and
              notify them that the request is rejected.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="wd-reject-reason">Reason (required)</Label>
            <div className="flex flex-wrap gap-1.5">
              {[
                "Invalid UPI ID",
                "UPI ID does not match account name",
                "Bank server issue — please retry",
                "Verification needed",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className="rounded-full border border-border-subtle bg-background px-2.5 py-1 text-[12px] font-medium text-muted-text transition-colors hover:border-aegean hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                >
                  {preset}
                </button>
              ))}
            </div>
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
              Reject &amp; refund coins
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
