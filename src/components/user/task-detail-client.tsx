"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  ImagePlus,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { cancelTaskAction, startTaskAction, submitProofAction } from "@/app/actions/tasks";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { ProofType, SubmissionStatus } from "@/lib/constants";
import { formatCoins, formatDate } from "@/lib/utils";

interface TaskDetailProps {
  task: {
    id: string;
    title: string;
    imagePath: string;
    shortDescription: string;
    instructions: string[];
    categoryName: string;
    taskUrl: string;
    coinReward: number;
    proofType: ProofType;
    endsAt: string;
    slotsLeft: number;
    isExpired: boolean;
  };
  submission: {
    id: string;
    status: SubmissionStatus;
    proofPath: string | null;
    proofText: string | null;
    rejectReason: string | null;
  } | null;
}

export function TaskDetailClient({ task, submission }: TaskDetailProps) {
  const router = useRouter();
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [starting, setStarting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const [proofText, setProofText] = useState(submission?.proofText || "");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);

  const handleFileChange = (nextFile: File | null) => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(nextFile);
    setFilePreview(nextFile ? URL.createObjectURL(nextFile) : null);
  };

  const handleCancelTask = async () => {
    setCancelling(true);
    const res = await cancelTaskAction(task.id, cancelReason);
    setCancelling(false);
    setCancelModalOpen(false);
    if (!res.success) {
      toast.error(res.error || "Could not cancel task");
      return;
    }
    toast.success("Task cancelled and moved to Rejected Tasks.");
    router.push("/rejected");
    router.refresh();
  };

  const handleConfirmStart = async () => {
    setStarting(true);
    const res = await startTaskAction(task.id);
    setStarting(false);
    setConfirmStep(0);
    if (!res.success) {
      toast.error(res.error || "Could not start task");
      return;
    }
    toast.success("Task started! Submit your proof when ready.");
    router.refresh();
  };

  const handleRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submission) return;
    if (
      (task.proofType === "screenshot" || task.proofType === "both") &&
      !file &&
      !submission.proofPath
    ) {
      toast.error("Please upload a screenshot showing your proof.");
      return;
    }
    if (
      (task.proofType === "text" || task.proofType === "both") &&
      proofText.trim().length < 3
    ) {
      toast.error("Please enter your written proof before submitting.");
      return;
    }
    setSubmitConfirmOpen(true);
  };

  const handleSubmitProof = async () => {
    if (!submission) return;
    setSubmitting(true);
    setSubmitConfirmOpen(false);

    try {
      let uploadedPath: string | null = submission.proofPath;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        const uploadRes = await fetch("/api/proofs/upload", { method: "POST", body: fd });
        const uploadJson = (await uploadRes.json()) as { path?: string; error?: string };
        if (!uploadRes.ok || !uploadJson.path) {
          toast.error(uploadJson.error || "Proof image upload failed");
          setSubmitting(false);
          return;
        }
        uploadedPath = uploadJson.path;
      }

      const res = await submitProofAction({
        submissionId: submission.id,
        proofPath: uploadedPath,
        proofText,
      });
      if (!res.success) {
        toast.error(res.error || "Could not submit proof");
        setSubmitting(false);
        return;
      }

      toast.success("Proof submitted for admin review!");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmitProof =
    submission &&
    (submission.status === "in_progress" || submission.status === "rejected") &&
    !task.isExpired;

  return (
    <div className="space-y-6">
      <Link
        href="/tasks"
        className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-aegean-dark hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to tasks
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="overflow-hidden p-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={task.imagePath}
              alt={task.title}
              className="h-56 w-full border-b border-border-subtle object-cover sm:h-64"
            />
            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{task.categoryName}</Badge>
                <Badge variant="accent">
                  <Coins aria-hidden="true" />
                  {formatCoins(task.coinReward)} coins
                </Badge>
                {submission && <SubmissionStatusBadge status={submission.status} />}
              </div>

              <h1 className="type-page-title">{task.title}</h1>
              <p className="text-[15px] text-muted-text">{task.shortDescription}</p>

              {task.taskUrl && (
                <div className="flex flex-col gap-3 rounded-[14px] bg-aegean p-4 text-white sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-white/80">
                      Step 1 · Required task link
                    </p>
                    <p className="truncate text-[14px] font-medium text-white">
                      {task.taskUrl}
                    </p>
                  </div>
                  <Button asChild variant="cta" className="shrink-0">
                    <a href={task.taskUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden="true" />
                      Open task link
                    </a>
                  </Button>
                </div>
              )}

              <div className="flex flex-wrap gap-4 border-t border-border-subtle pt-4 text-[14px] text-muted-text">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Deadline: <strong className="text-ink">{formatDate(task.endsAt)}</strong>
                </span>
                <span>
                  Slots left: <strong className="text-ink tabular-nums">{task.slotsLeft}</strong>
                </span>
                <span>
                  Proof required:{" "}
                  <strong className="capitalize text-ink">{task.proofType}</strong>
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Steps to complete</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ol className="list-decimal space-y-2.5 pl-5 text-[15px] text-ink">
                {task.instructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card className="p-6">
            {!submission && (
              <div className="space-y-4">
                <h2 className="type-section-title">Ready to start?</h2>
                <p className="text-[14px] text-muted-text">
                  You will be asked to confirm twice before this task is added to your list.
                </p>
                {task.isExpired ? (
                  <p className="rounded-[10px] border border-ink/20 bg-lime-tint px-3.5 py-2.5 text-[14px] font-semibold text-ink">
                    This task has expired.
                  </p>
                ) : task.slotsLeft <= 0 ? (
                  <p className="rounded-[10px] border border-ink/20 bg-lime-tint px-3.5 py-2.5 text-[14px] font-semibold text-ink">
                    All slots for this task are full.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <Button
                      variant="cta"
                      size="lg"
                      className="w-full"
                      onClick={() => setConfirmStep(1)}
                    >
                      Start Task
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="lg"
                      className="w-full"
                      onClick={() => setCancelModalOpen(true)}
                    >
                      <XCircle aria-hidden="true" />
                      Cancel Task
                    </Button>
                  </div>
                )}
              </div>
            )}

            {submission?.status === "under_review" && (
              <div className="space-y-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-aegean-tint text-aegean-dark">
                  <Clock className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="type-section-title">Under review</h2>
                <p className="text-[14px] text-muted-text">
                  Your proof has been submitted. Coins will be credited to your wallet after an
                  admin approves it.
                </p>
              </div>
            )}

            {submission?.status === "completed" && (
              <div className="space-y-3 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-tint text-success">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="type-section-title">Task completed</h2>
                <p className="text-[14px] text-muted-text">
                  Approved! <strong>{formatCoins(task.coinReward)} coins</strong> were credited to
                  your wallet.
                </p>
                <Button asChild variant="primary" className="w-full">
                  <Link href="/wallet">View wallet</Link>
                </Button>
              </div>
            )}

            {canSubmitProof && (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                <h2 className="type-section-title">
                  {submission.status === "rejected" ? "Resubmit proof" : "Submit proof"}
                </h2>

                {submission.status === "rejected" && submission.rejectReason && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[10px] border border-ink/25 bg-lime-tint p-3 text-[14px] text-ink"
                  >
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-bold">Previous proof rejected</p>
                      <p>{submission.rejectReason}</p>
                    </div>
                  </div>
                )}

                {(task.proofType === "screenshot" || task.proofType === "both") && (
                  <div className="space-y-2">
                    <Label htmlFor="proof-file">
                      Add screenshot / image proof (JPG, PNG, or WebP, max 5 MB)
                    </Label>
                    <label
                      htmlFor="proof-file"
                      className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-aegean/40 bg-aegean-tint/60 px-4 py-5 text-center transition-colors hover:border-aegean hover:bg-aegean-tint"
                    >
                      <ImagePlus className="h-7 w-7 text-aegean-dark" aria-hidden="true" />
                      <span className="text-[14px] font-semibold text-aegean-dark">
                        {file ? "Change screenshot image" : "Click to add screenshot image"}
                      </span>
                      <span className="text-[12px] text-muted-text">
                        JPG, PNG, or WebP · up to 5 MB
                      </span>
                    </label>
                    <input
                      id="proof-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                    {filePreview && (
                      <div className="relative overflow-hidden rounded-[12px] border border-border-subtle bg-surface p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={filePreview}
                          alt="Selected screenshot proof preview"
                          className="max-h-56 w-full rounded-[8px] object-contain"
                        />
                        <div className="mt-2 flex items-center justify-between gap-2 px-1">
                          <span className="truncate text-[12px] text-muted-text">
                            {file?.name}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => handleFileChange(null)}
                          >
                            <Trash2 aria-hidden="true" />
                            Remove
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="proof-text">
                    {task.proofType === "screenshot" ? "Optional note" : "Written proof"}
                  </Label>
                  <Textarea
                    id="proof-text"
                    value={proofText}
                    onChange={(e) => setProofText(e.target.value)}
                    placeholder="Enter your answer or helpful context for the reviewer..."
                    required={task.proofType === "text" || task.proofType === "both"}
                  />
                </div>

                <Button
                  type="submit"
                  variant="cta"
                  size="lg"
                  className="w-full"
                  isLoading={submitting}
                >
                  <Upload aria-hidden="true" />
                  Submit for review
                </Button>

                {submission.status === "in_progress" && (
                  <Button
                    type="button"
                    variant="destructive"
                    className="w-full"
                    onClick={() => setCancelModalOpen(true)}
                  >
                    <XCircle aria-hidden="true" />
                    Cancel Task
                  </Button>
                )}
              </form>
            )}
          </Card>
        </div>
      </div>

      {/* Popup 1: Start this task? */}
      <Dialog
        open={confirmStep === 1}
        onOpenChange={(open) => {
          if (!open) setConfirmStep(0);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start this task?</DialogTitle>
            <DialogDescription>Do you really want to do this task?</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmStep(0)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setConfirmStep(2)}>
              Yes, continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Popup 2: Confirm once more */}
      <Dialog
        open={confirmStep === 2}
        onOpenChange={(open) => {
          if (!open) setConfirmStep(0);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm once more</DialogTitle>
            <DialogDescription>
              Do you really want to complete this task? It will be added to My Tasks.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-[12px] border border-border-subtle bg-linen-subtle/50 p-4">
            <p className="font-bold text-ink">{task.title}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-scarlet px-3 py-1 text-[13px] font-bold text-white">
              <Coins className="h-4 w-4 text-white" aria-hidden="true" />
              Reward: {formatCoins(task.coinReward)} coins
            </p>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setConfirmStep(1)}>
              Go back
            </Button>
            <Button variant="cta" isLoading={starting} onClick={handleConfirmStart}>
              Yes, I confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Submit Task Confirmation Popup */}
      <Dialog open={submitConfirmOpen} onOpenChange={setSubmitConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit task for review?</DialogTitle>
            <DialogDescription>
              Please double-check that you have completed all task steps and your proof is clear.
              Once submitted, an admin will review it and credit{" "}
              <strong>{formatCoins(task.coinReward)} coins</strong> after approval.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-[12px] border border-border-subtle bg-linen-subtle/50 p-4 text-[14px]">
            <p className="font-bold text-ink">{task.title}</p>
            {file && (
              <p className="mt-1 text-muted-text">
                Screenshot attached: <strong className="text-ink">{file.name}</strong>
              </p>
            )}
            {proofText.trim() && (
              <p className="mt-1 line-clamp-2 text-muted-text">
                Note: <span className="text-ink">{proofText.trim()}</span>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setSubmitConfirmOpen(false)}>
              Go back
            </Button>
            <Button variant="cta" isLoading={submitting} onClick={handleSubmitProof}>
              Yes, submit task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Task Confirmation Popup */}
      <Dialog open={cancelModalOpen} onOpenChange={setCancelModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this task?</DialogTitle>
            <DialogDescription>
              This task will be moved to your Rejected Tasks list and the admin will be notified.
              You can resubmit it later before the deadline.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Reason (optional)</Label>
            <Textarea
              id="cancel-reason"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Unable to complete this task right now..."
            />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setCancelModalOpen(false)}>
              Keep task
            </Button>
            <Button
              variant="destructive"
              isLoading={cancelling}
              onClick={handleCancelTask}
            >
              <XCircle aria-hidden="true" />
              Yes, cancel task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
