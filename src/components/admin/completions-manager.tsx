"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Coins, Copy, Image as ImageIcon, Wallet, XCircle } from "lucide-react";
import { toast } from "sonner";
import { approveSubmissionAction, rejectSubmissionAction } from "@/app/actions/admin";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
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
import type { SubmissionStatus } from "@/lib/constants";
import { formatCoins, formatDateTime } from "@/lib/utils";

export interface ReviewQueueItem {
  id: string;
  taskTitle: string;
  coinReward: number;
  userName: string;
  userEmail: string;
  userUpiId: string | null;
  status: SubmissionStatus;
  proofPath: string | null;
  proofText: string | null;
  rejectReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
}

export function CompletionsManager({ items }: { items: ReviewQueueItem[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<"under_review" | "completed" | "rejected" | "all">(
    "under_review"
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectItem, setRejectItem] = useState<ReviewQueueItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const filtered = items.filter((item) => filter === "all" || item.status === filter);

  const handleApprove = async (item: ReviewQueueItem) => {
    setBusyId(item.id);
    const res = await approveSubmissionAction(item.id);
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Approval failed");
      return;
    }
    toast.success(`Approved! +${item.coinReward} coins credited once.`);
    router.refresh();
  };

  const handleReject = async () => {
    if (!rejectItem) return;
    setBusyId(rejectItem.id);
    const res = await rejectSubmissionAction({
      submissionId: rejectItem.id,
      reason: rejectReason,
    });
    setBusyId(null);
    if (!res.success) {
      toast.error(res.error || "Rejection failed");
      return;
    }
    toast.success("Submission rejected");
    setRejectItem(null);
    setRejectReason("");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Completions"
        description="Review submitted proofs oldest first. Approving credits coins exactly once."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "under_review", label: "Pending" },
            { key: "completed", label: "Approved" },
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
          title="Queue is clear"
          description="There are no task submissions matching this filter right now."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <Card key={item.id} className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <SubmissionStatusBadge status={item.status} />
                    <Badge variant="accent">
                      <Coins aria-hidden="true" />
                      {formatCoins(item.coinReward)} coins
                    </Badge>
                    {item.submittedAt && (
                      <span className="text-[12px] text-muted-text">
                        Submitted {formatDateTime(item.submittedAt)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="text-[18px] font-bold text-ink">{item.taskTitle}</h2>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-[10px] border border-aegean/25 bg-aegean-tint/60 px-3 py-2">
                        <span
                          aria-hidden="true"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-aegean text-[12px] font-bold text-white"
                        >
                          {(item.userName || item.userEmail || "U")
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join("")
                            .toUpperCase()}
                        </span>
                        <span className="text-[15px] font-bold text-ink">{item.userName}</span>
                        <span className="truncate text-[13px] text-muted-text">
                          {item.userEmail}
                        </span>
                      </div>

                      {item.userUpiId ? (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(item.userUpiId!);
                              toast.success(`Copied UPI ID: ${item.userUpiId}`);
                            } catch {
                              toast.error("Could not copy UPI ID");
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-[10px] border border-success/30 bg-success-tint px-3 py-2 text-[13px] font-semibold text-success hover:bg-success/15"
                        >
                          <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>UPI: {item.userUpiId}</span>
                          <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-attention-text/25 bg-attention-bg px-3 py-2 text-[12px] font-medium text-attention-text">
                          <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          No UPI ID added
                        </span>
                      )}
                    </div>
                  </div>

                  {item.proofText && (
                    <div className="rounded-[12px] border border-border-subtle bg-background/60 p-4 text-[14px] text-ink">
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-text">
                        Text proof
                      </p>
                      <p>{item.proofText}</p>
                    </div>
                  )}

                  {item.proofPath ? (
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewUrl(`/api/proofs/${encodeURIComponent(item.proofPath!)}`)
                        }
                        className="inline-flex items-center gap-2 rounded-[10px] border border-aegean bg-aegean-tint px-3.5 py-2 text-[14px] font-semibold text-aegean-dark hover:bg-aegean/20"
                      >
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                        View uploaded screenshot
                      </button>
                    </div>
                  ) : (
                    <p className="text-[13px] font-medium text-muted-text">
                      No image uploaded
                    </p>
                  )}

                  {item.rejectReason && (
                    <p className="rounded-[10px] border border-ink/20 bg-lime-tint px-3.5 py-2 text-[14px] text-ink">
                      <strong>Rejection reason:</strong> {item.rejectReason}
                    </p>
                  )}
                </div>

                {item.status === "under_review" && (
                  <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col">
                    <Button
                      variant="primary"
                      isLoading={busyId === item.id}
                      onClick={() => handleApprove(item)}
                    >
                      <CheckCircle2 aria-hidden="true" />
                      Approve (+{item.coinReward})
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={() => {
                        setRejectItem(item);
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

      {/* Reject Reason Dialog */}
      <Dialog open={!!rejectItem} onOpenChange={(open) => !open && setRejectItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject submission</DialogTitle>
            <DialogDescription>
              Explain what is missing or needs correction for {rejectItem?.userName}. No coins will
              be credited.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-proof-reason">Rejection reason (required)</Label>
            <Textarea
              id="reject-proof-reason"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Screenshot is cropped or missing the confirmation message."
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRejectItem(null)}>
              Cancel
            </Button>
            <Button variant="destructive" isLoading={!!busyId} onClick={handleReject}>
              Confirm reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Full-size proof image viewer */}
      <Dialog open={!!previewUrl} onOpenChange={(open) => !open && setPreviewUrl(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Proof screenshot</DialogTitle>
          </DialogHeader>
          {previewUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Submitted task proof"
              className="max-h-[70vh] w-full rounded-[10px] border border-border-subtle object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
