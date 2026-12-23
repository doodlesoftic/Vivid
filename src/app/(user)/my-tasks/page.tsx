import Link from "next/link";
import { CheckCircle2, Coins, FileClock, PlayCircle, XCircle } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requireApprovedUser } from "@/lib/auth";
import type { SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { cn, formatCoins, formatDateTime } from "@/lib/utils";

type TabKey = "in_progress" | "in_review" | "approved" | "rejected";

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireApprovedUser();
  const { tab: rawTab } = await searchParams;
  const activeTab: TabKey =
    rawTab === "in_progress" ||
    rawTab === "in_review" ||
    rawTab === "approved" ||
    rawTab === "rejected"
      ? rawTab
      : "approved";

  const supabase = await createClient();

  const [{ data: subs }, { data: rewardTxns }] = await Promise.all([
    supabase
      .from("task_submissions")
      .select("id, task_id, status, reject_reason, started_at, submitted_at, reviewed_at")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false }),
    supabase
      .from("wallet_transactions")
      .select("id, submission_id, amount, note, created_at")
      .eq("user_id", user.id)
      .eq("type", "task_reward")
      .gt("amount", 0)
      .order("created_at", { ascending: false }),
  ]);

  const taskIds = Array.from(new Set((subs ?? []).map((s) => s.task_id)));
  const { data: tasks } = taskIds.length
    ? await supabase.from("tasks").select("id, title, coin_reward, ends_at, status").in("id", taskIds)
    : {
        data: [] as Array<{
          id: string;
          title: string;
          coin_reward: number;
          ends_at: string;
          status: string;
        }>,
      };

  const taskMap = new Map((tasks ?? []).map((t) => [t.id, t]));
  const subTxnMap = new Map(
    (rewardTxns ?? [])
      .filter((t) => t.submission_id)
      .map((t) => [t.submission_id as string, Number(t.amount || 0)])
  );

  const inProgress = (subs ?? []).filter((s) => s.status === "in_progress");
  const inReview = (subs ?? []).filter((s) => s.status === "under_review");
  const rejected = (subs ?? []).filter((s) => s.status === "rejected");

  const activeApproved = (subs ?? [])
    .filter((s) => s.status === "completed")
    .map((s) => ({
      id: s.id,
      taskId: s.task_id as string | null,
      title: taskMap.get(s.task_id)?.title || "Task",
      coins: subTxnMap.get(s.id) ?? taskMap.get(s.task_id)?.coin_reward ?? 0,
      date: s.reviewed_at || s.started_at,
      archived: false,
    }));

  const historicalApproved = (rewardTxns ?? [])
    .filter((t) => !t.submission_id)
    .map((t) => ({
      id: `txn-${t.id}`,
      taskId: null as string | null,
      title:
        (t.note || "Task reward").replace(/^Reward for approved task:\s*/i, "").trim() ||
        "Completed task",
      coins: Number(t.amount || 0),
      date: t.created_at,
      archived: true,
    }));

  const approved = [...activeApproved, ...historicalApproved].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  const tabs: Array<{ key: TabKey; label: string; count: number }> = [
    { key: "in_progress", label: "In progress", count: inProgress.length },
    { key: "in_review", label: "In review", count: inReview.length },
    { key: "approved", label: "Completed tasks", count: approved.length },
    { key: "rejected", label: "Rejected", count: rejected.length },
  ];

  const nowMs = new Date().getTime();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
          My tasks
        </h1>
        <p className="mt-1 text-[14px] text-muted-text">
          Track started, submitted, approved, and rejected tasks in one place.
        </p>
      </div>

      {/* Tabs with counts */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Link
              key={tab.key}
              href={`/my-tasks?tab=${tab.key}`}
              className={cn(
                "inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border px-3.5 text-[14px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean",
                active
                  ? "border-aegean bg-aegean text-white font-semibold"
                  : "border-border-subtle bg-surface text-muted-text hover:border-aegean hover:text-ink"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                  active ? "bg-white/20 text-white" : "bg-background text-muted-text"
                )}
              >
                {tab.count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "approved" && (
        approved.length === 0 ? (
          <EmptyState
            title="No approved tasks yet"
            description="Complete a task and submit proof. Once approved, it appears here."
            icon={<CheckCircle2 className="h-8 w-8" />}
            action={
              <Button asChild variant="primary">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {approved.map((item) => (
              <Card
                key={item.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <SubmissionStatusBadge status="completed" />
                    <Badge variant="accent">
                      <Coins aria-hidden="true" />+{formatCoins(item.coins)} coins
                    </Badge>
                  </div>
                  <h2 className="text-[16px] font-semibold text-ink">{item.title}</h2>
                  <p className="text-[13px] text-muted-text">
                    Approved {formatDateTime(item.date)}
                    {item.archived ? " · Task no longer active — reward kept" : ""}
                  </p>
                </div>
                {item.taskId && (
                  <Button asChild variant="secondary" size="sm" className="min-h-[40px] self-start sm:self-auto">
                    <Link href={`/tasks/${item.taskId}`}>View details</Link>
                  </Button>
                )}
              </Card>
            ))}
          </div>
        )
      )}

      {activeTab === "in_progress" && (
        inProgress.length === 0 ? (
          <EmptyState
            title="No tasks in progress"
            description="Start a task from the Tasks page to begin earning coins."
            icon={<PlayCircle className="h-8 w-8" />}
            action={
              <Button asChild variant="primary">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {inProgress.map((s) => {
              const t = taskMap.get(s.task_id);
              return (
                <Card
                  key={s.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubmissionStatusBadge status={s.status as SubmissionStatus} />
                      <Badge variant="accent">
                        <Coins aria-hidden="true" />+{formatCoins(t?.coin_reward || 0)} coins
                      </Badge>
                    </div>
                    <h2 className="text-[16px] font-semibold text-ink">
                      {t?.title || "Task"}
                    </h2>
                    <p className="text-[13px] text-muted-text">
                      Started {formatDateTime(s.started_at)}
                    </p>
                  </div>
                  <Button asChild variant="primary" size="sm" className="min-h-[40px] self-start sm:self-auto">
                    <Link href={`/tasks/${s.task_id}`}>Continue</Link>
                  </Button>
                </Card>
              );
            })}
          </div>
        )
      )}

      {activeTab === "in_review" && (
        inReview.length === 0 ? (
          <EmptyState
            title="No proofs in review"
            description="Submitted proofs waiting for admin verification appear here."
            icon={<FileClock className="h-8 w-8" />}
            action={
              <Button asChild variant="primary">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {inReview.map((s) => {
              const t = taskMap.get(s.task_id);
              return (
                <Card
                  key={s.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubmissionStatusBadge status={s.status as SubmissionStatus} />
                      <Badge variant="accent">
                        <Coins aria-hidden="true" />+{formatCoins(t?.coin_reward || 0)} coins
                      </Badge>
                    </div>
                    <h2 className="text-[16px] font-semibold text-ink">
                      {t?.title || "Task"}
                    </h2>
                    <p className="text-[13px] text-muted-text">
                      Submitted {formatDateTime(s.submitted_at || s.started_at)}
                    </p>
                  </div>
                  <Button asChild variant="secondary" size="sm" className="min-h-[40px] self-start sm:self-auto">
                    <Link href={`/tasks/${s.task_id}`}>View details</Link>
                  </Button>
                </Card>
              );
            })}
          </div>
        )
      )}

      {activeTab === "rejected" && (
        rejected.length === 0 ? (
          <EmptyState
            title="No rejected tasks"
            description="Great work! You have no rejected or cancelled tasks."
            icon={<XCircle className="h-8 w-8" />}
            action={
              <Button asChild variant="primary">
                <Link href="/tasks">Browse tasks</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {rejected.map((s) => {
              const t = taskMap.get(s.task_id);
              const canResubmit =
                Boolean(t) &&
                t?.status === "published" &&
                new Date(t.ends_at).getTime() > nowMs;
              return (
                <Card key={s.id} className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SubmissionStatusBadge status={s.status as SubmissionStatus} />
                    {s.reviewed_at && (
                      <span className="text-[12px] text-muted-text">
                        Reviewed {formatDateTime(s.reviewed_at)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-[16px] font-semibold text-ink">
                    {t?.title || "Task"}
                  </h2>
                  <p className="rounded-[10px] border border-error-text/20 bg-error-tint px-3.5 py-2.5 text-[14px] text-error-text">
                    <strong>Reason:</strong> {s.reject_reason || "Proof did not meet requirements."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {canResubmit && (
                      <Button asChild variant="cta" size="sm" className="min-h-[40px]">
                        <Link href={`/tasks/${s.task_id}`}>Resubmit</Link>
                      </Button>
                    )}
                    <Button asChild variant="secondary" size="sm" className="min-h-[40px]">
                      <Link href={`/tasks/${s.task_id}`}>View details</Link>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}
