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
  ShieldCheck,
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
import {
  ALLOWED_PROOF_MIME_TYPES,
  MAX_PROOF_FILE_BYTES,
  type ProofType,
  type SubmissionStatus,
} from "@/lib/constants";
import { cn, formatCoins, formatDate } from "@/lib/utils";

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

function uploadProofWithProgress(
  file: File,
  onProgress: (pct: number) => void
): Promise<{ path?: string; error?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/proofs/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText) as { path?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && json.path) {
          resolve({ path: json.path });
        } else {
          resolve({ error: json.error || "Proof image upload failed." });
        }
      } catch {
        resolve({ error: "Proof image upload failed." });
      }
    };

    xhr.onerror = () => resolve({ error: "Network error while uploading image." });

    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

function ProgressTracker({ status }: { status: SubmissionStatus | null }) {
  const steps = [
    { key: "started", label: "Started" },
    { key: "submitted", label: "Submitted" },
    { key: "in_review", label: "In review" },
    {
      key: "outcome",
      label: status === "rejected" ? "Rejected" : "Approved",
    },
  ];

  const activeIdx =
    !status
      ? -1
      : status === "in_progress"
        ? 0
        : status === "under_review"
          ? 2
          : 3;

  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Task progress">
      {steps.map((step, idx) => {
        const done = idx < activeIdx || (idx === activeIdx && status === "completed");
        const current = idx === activeIdx && status !== "completed";
        const isRejectedEnd = idx === 3 && status === "rejected";
        return (
          <li key={step.key} className="space-y-1.5 text-center">
            <div
              className={cn(
                "h-2 rounded-full transition-colors",
                isRejectedEnd
                  ? "bg-error-text"
                  : done
                    ? "bg-success"
                    : current
                      ? "bg-aegean"
                      : "bg-border-subtle"
              )}
            />
            <p
              className={cn(
                "text-[11px] font-medium",
                isRejectedEnd
                  ? "text-error-text font-semibold"
                  : done
                    ? "text-success"
                    : current
                      ? "text-aegean font-semibold"
                      : "text-muted-text"
              )}
            >
              {step.label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function TaskDetailClient({
  task,
  submission,
  userUpiId,
}: TaskDetailProps & { userUpiId: string | null }) {
  const router = useRouter();
  const [confirmStep, setConfirmStep] = useState<0 | 1 | 2>(0);
  const [starting, setStarting] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const [proofText, setProofText] = useState(submission?.proofText || "");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const handleFileChange = (nextFile: File | null) => {
    setFileError(null);
    if (!nextFile) {
      if (filePreview) URL.revokeObjectURL(filePreview);
      setFile(null);
      setFilePreview(null);
      return;
    }

    if (
      !ALLOWED_PROOF_MIME_TYPES.includes(
        nextFile.type as (typeof ALLOWED_PROOF_MIME_TYPES)[number]
      )
    ) {
      setFileError("Please select a JPG, PNG, or WebP image.");
      return;
    }
    if (nextFile.size > MAX_PROOF_FILE_BYTES) {
      setFileError("Image must be 5 MB or smaller.");
      return;
    }

    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(nextFile);
    setFilePreview(URL.createObjectURL(nextFile));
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
    toast.success("Task cancelled and moved to My tasks.");
    router.push("/my-tasks?tab=rejected");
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
    if (!submission || submitting) return;
    if (proofText.trim().length < 1 && !file && !submission.proofPath) {
      toast.error("Please enter your written response before submitting.");
      return;
    }
    setSubmitConfirmOpen(true);
  };

  const handleSubmitProof = async () => {
    if (!submission || submitting) return;
    setSubmitting(true);
    setSubmitConfirmOpen(false);
    setUploadProgress(0);

    try {
      let uploadedPath: string | null = submission.proofPath;
      if (file) {
        const uploadResult = await uploadProofWithProgress(file, setUploadProgress);
        if (!uploadResult.path) {
          toast.error(uploadResult.error || "Proof image upload failed.");
          return;
        }
        uploadedPath = uploadResult.path;
      }

      const res = await submitProofAction({
        submissionId: submission.id,
        proofPath: uploadedPath,
        proofText,
      });
      if (!res.success) {
        // Typed text stays preserved in state!
        toast.error(res.error || "Could not submit proof.");
        return;
      }

      setSubmittedSuccess(true);
      toast.success("Proof sent for review!");
      router.refresh();
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const canSubmitProof =
    !submittedSuccess &&
    submission &&
    (submission.status === "in_progress" || submission.status === "rejected") &&
    !task.isExpired;

  return (
    <div className="space-y-6">
      <Link
        href="/tasks"
        className="inline-flex items-center gap-1.5 rounded-[6px] text-[14px] font-medium text-aegean hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to tasks
      </Link>

      {/* Progress tracker card */}
      <Card className="p-4 sm:p-5">
        <ProgressTracker
          status={submittedSuccess ? "under_review" : (submission?.status ?? null)}
        />
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="overflow-hidden p-0">
            <div className="flex h-60 items-center justify-center border-b border-border-subtle bg-background sm:h-72">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={task.imagePath}
                alt={task.title}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral">{task.categoryName}</Badge>
                <Badge variant="accent">
                  <Coins aria-hidden="true" />
                  {formatCoins(task.coinReward)} coins
                </Badge>
                {submission && (
                  <SubmissionStatusBadge
                    status={submittedSuccess ? "under_review" : submission.status}
                  />
                )}
              </div>

              <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-ink">
                {task.title}
              </h1>
              <p className="text-[15px] text-muted-text">{task.shortDescription}</p>

              {task.taskUrl && (
                <div className="flex flex-col gap-3 rounded-[12px] bg-aegean p-4 text-white sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-white/80">
                      Step 1 · Required task link
                    </p>
                    <p className="truncate text-[14px] font-medium text-white">
                      {task.taskUrl}
                    </p>
                  </div>
                  <Button asChild variant="cta" className="min-h-[44px] shrink-0">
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
                  Proof type: <strong className="capitalize text-ink">{task.proofType}</strong>
                </span>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-[18px]">Steps to complete</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <ol className="list-decimal space-y-2.5 pl-5 text-[15px] text-ink">
                {task.instructions.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>

              <div className="flex items-start gap-2.5 rounded-[10px] border border-aegean/25 bg-aegean-tint/50 p-3.5 text-[13px] text-ink">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-aegean" aria-hidden="true" />
                <div>
                  <p className="font-semibold">What counts as valid proof</p>
                  <p className="mt-0.5 text-muted-text">
                    Include a clear written confirmation (such as your handle, comment text, or
                    completion note). Adding a screenshot is optional.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-5">
          <Card className="p-5 sm:p-6">
            {!submission && !submittedSuccess && (
              <div className="space-y-4">
                <h2 className="text-[20px] font-bold text-ink">Ready to start?</h2>
                <p className="text-[14px] text-muted-text">
                  You will be asked to confirm twice before this task is added to My tasks.
                </p>
                {task.isExpired ? (
                  <p className="rounded-[10px] border border-error-text/20 bg-error-tint px-3.5 py-2.5 text-[14px] font-medium text-error-text">
                    This task has expired.
                  </p>
                ) : task.slotsLeft <= 0 ? (
                  <p className="rounded-[10px] border border-attention-text/25 bg-attention-bg px-3.5 py-2.5 text-[14px] font-medium text-attention-text">
                    This task has already been completed. Please wait for another task.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <Button
                      variant="cta"
                      size="lg"
                      className="min-h-[44px] w-full"
                      onClick={() => setConfirmStep(1)}
                    >
                      Start Task
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="lg"
                      className="min-h-[44px] w-full border-error-text/30 text-error-text hover:bg-error-tint"
                      onClick={() => setCancelModalOpen(true)}
                    >
                      <XCircle aria-hidden="true" />
                      Cancel Task
                    </Button>
                  </div>
                )}
              </div>
            )}

            {(submittedSuccess || submission?.status === "under_review") && (
              <div className="space-y-4 text-center py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-attention-bg text-attention-text">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-[20px] font-bold text-ink">Proof sent for review</h2>
                <p className="text-[14px] text-muted-text">
                  An admin will verify your proof. Coins are credited to your wallet once approved.
                </p>
                <Button asChild variant="primary" className="min-h-[44px] w-full">
                  <Link href="/my-tasks?tab=in_review">View My tasks</Link>
                </Button>
              </div>
            )}

            {!submittedSuccess && submission?.status === "completed" && (
              <div className="space-y-3 text-center py-2">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-tint text-success">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="text-[20px] font-bold text-ink">Task approved</h2>
                <p className="text-[14px] text-muted-text">
                  <strong>{formatCoins(task.coinReward)} coins</strong> were credited to your
                  wallet.
                </p>
                <Button asChild variant="primary" className="min-h-[44px] w-full">
                  <Link href="/wallet">View wallet</Link>
                </Button>
              </div>
            )}

            {canSubmitProof && (
              <form onSubmit={handleRequestSubmit} className="space-y-4">
                <h2 className="text-[20px] font-bold text-ink">
                  {submission.status === "rejected" ? "Resubmit proof" : "Submit proof"}
                </h2>

                {submission.status === "rejected" && submission.rejectReason && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[10px] border border-error-text/25 bg-error-tint p-3 text-[14px] text-error-text"
                  >
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">Previous proof rejected</p>
                      <p>{submission.rejectReason}</p>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="proof-file">
                    Screenshot / image (optional — JPG, PNG, or WebP, max 5 MB)
                  </Label>
                  <label
                    htmlFor="proof-file"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[12px] border-2 border-dashed border-aegean bg-aegean-tint/40 px-4 py-5 text-center transition-colors hover:bg-aegean-tint"
                  >
                    <ImagePlus className="h-7 w-7 text-aegean" aria-hidden="true" />
                    <span className="text-[14px] font-semibold text-aegean">
                      {file ? "Change screenshot image" : "Add image (optional)"}
                    </span>
                    <span className="text-[12px] text-muted-text">
                      JPG, PNG, or WebP · up to 5 MB · text-only is valid
                    </span>
                  </label>
                  <input
                    id="proof-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                  {fileError && (
                    <p role="alert" className="text-[13px] font-medium text-error-text">
                      {fileError}
                    </p>
                  )}
                  {filePreview && (
                    <div className="overflow-hidden rounded-[12px] border border-border-subtle bg-background p-2">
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
                          className="border-error-text/30 text-error-text hover:bg-error-tint"
                          onClick={() => handleFileChange(null)}
                        >
                          <Trash2 aria-hidden="true" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="proof-text">Your response / proof text</Label>
                  <Textarea
                    id="proof-text"
                    value={proofText}
                    onChange={(e) => setProofText(e.target.value)}
                    placeholder="Write your completed task details or handle here..."
                    rows={4}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 rounded-[10px] border border-border-subtle bg-background px-3.5 py-2.5 text-[13px]">
                  <span className="truncate text-muted-text">
                    Payout UPI:{" "}
                    <strong className={userUpiId ? "text-ink" : "text-attention-text"}>
                      {userUpiId || "Not added yet"}
                    </strong>
                  </span>
                  <Link
                    href="/profile"
                    className="shrink-0 font-semibold text-aegean hover:underline"
                  >
                    {userUpiId ? "Edit" : "Add UPI"}
                  </Link>
                </div>

                {submitting && uploadProgress > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[12px] text-muted-text">
                      <span>Uploading image...</span>
                      <span className="tabular-nums">{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-border-subtle">
                      <div
                        className="h-full bg-aegean transition-all duration-150"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="cta"
                  size="lg"
                  className="min-h-[44px] w-full"
                  disabled={submitting}
                  isLoading={submitting}
                >
                  <Upload aria-hidden="true" />
                  Submit for review
                </Button>

                {submission.status === "in_progress" && (
                  <Button
                    type="button"
                    variant="destructive"
                    className="min-h-[44px] w-full border-error-text/30 text-error-text hover:bg-error-tint"
                    disabled={submitting}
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
              Do you really want to complete this task? It will be added to My tasks.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-[12px] border border-border-subtle bg-background p-4">
            <p className="font-semibold text-ink">{task.title}</p>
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
              Once submitted, an admin will review it and credit{" "}
              <strong>{formatCoins(task.coinReward)} coins</strong> after approval.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-[12px] border border-border-subtle bg-background p-4 text-[14px]">
            <p className="font-semibold text-ink">{task.title}</p>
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
              This task will be moved to My tasks (Rejected) and the admin will be notified.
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
              className="border-error-text/40 bg-error-text text-white hover:bg-error-text/90"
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
