import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Coins,
  FileClock,
  ListTodo,
  PlayCircle,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { SubmissionStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireApprovedUser } from "@/lib/auth";
import type { SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback } from "@/lib/types";
import { formatCoins, formatDate, formatDateTime } from "@/lib/utils";

function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}

export default async function UserHomePage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [
    { data: tasksData },
    { data: categoriesData },
    { data: mySubsData },
    { data: takenSubsData },
    { data: txnsData },
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("id, title, short_description, image_path, category_id, coin_reward, ends_at, max_completions, status")
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name"),
    supabase
      .from("task_submissions")
      .select("id, task_id, status, reject_reason, started_at, submitted_at, reviewed_at")
      .eq("user_id", user.id)
      .order("started_at", { ascending: false }),
    supabase
      .from("task_submissions")
      .select("task_id")
      .in("status", ["under_review", "completed"]),
    supabase
      .from("wallet_transactions")
      .select("id, submission_id, amount, type, note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const catMap = new Map((categoriesData ?? []).map((c) => [c.id, c.name]));
  const taskMap = new Map((tasksData ?? []).map((t) => [t.id, t]));
  const mySubs = mySubsData ?? [];
  const mySubMap = new Map(mySubs.map((s) => [s.task_id, s]));
  const txns = txnsData ?? [];

  const takenCountMap = new Map<string, number>();
  for (const row of takenSubsData ?? []) {
    takenCountMap.set(row.task_id, (takenCountMap.get(row.task_id) || 0) + 1);
  }

  // Wallet balance & earned this month (local month boundary fallback via JS Date)
  const balance = txns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const now = new Date();
  const monthStartMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const earnedThisMonth = txns
    .filter((t) => Number(t.amount || 0) > 0 && new Date(t.created_at).getTime() >= monthStartMs)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  // Counts
  const availableTasks = (tasksData ?? []).filter((t) => {
    const sub = mySubMap.get(t.id);
    if (sub && sub.status === "completed") return false;
    const isExpired = new Date(t.ends_at).getTime() < now.getTime();
    const slotsLeft = Math.max(0, t.max_completions - (takenCountMap.get(t.id) || 0));
    return !isExpired && slotsLeft > 0;
  });

  const inProgressSubs = mySubs.filter((s) => s.status === "in_progress");
  const inReviewSubs = mySubs.filter((s) => s.status === "under_review");
  const rejectedSubs = mySubs.filter((s) => s.status === "rejected");
  const unlinkedRewardsCount = txns.filter(
    (t) => t.type === "task_reward" && !t.submission_id && Number(t.amount || 0) > 0
  ).length;
  const approvedCount =
    mySubs.filter((s) => s.status === "completed").length + unlinkedRewardsCount;

  const isFirstVisit = mySubs.length === 0 && txns.length === 0;
  const firstName = (user.fullName || "there").trim().split(/\s+/)[0];

  // Recommended 3 tasks (open tasks user hasn't started or finished yet)
  const recommendedTasks = availableTasks
    .filter((t) => !mySubMap.has(t.id))
    .slice(0, 3);

  // Recent 5 activities combining submissions and wallet rewards
  const activities: Array<{ id: string; title: string; meta: string; at: string; href: string }> = [];
  for (const s of mySubs) {
    const t = taskMap.get(s.task_id);
    const taskTitle = t?.title || "Task";
    if (s.reviewed_at && s.status === "completed") {
      activities.push({
        id: `app-${s.id}`,
        title: `Approved: ${taskTitle}`,
        meta: `+${formatCoins(t?.coin_reward || 0)} coins`,
        at: s.reviewed_at,
        href: "/my-tasks?tab=approved",
      });
    } else if (s.reviewed_at && s.status === "rejected") {
      activities.push({
        id: `rej-${s.id}`,
        title: `Rejected: ${taskTitle}`,
        meta: s.reject_reason || "Needs resubmission",
        at: s.reviewed_at,
        href: `/tasks/${s.task_id}`,
      });
    } else if (s.submitted_at && s.status === "under_review") {
      activities.push({
        id: `sub-${s.id}`,
        title: `Submitted proof: ${taskTitle}`,
        meta: "In review",
        at: s.submitted_at,
        href: `/tasks/${s.task_id}`,
      });
    } else {
      activities.push({
        id: `start-${s.id}`,
        title: `Started: ${taskTitle}`,
        meta: "In progress",
        at: s.started_at,
        href: `/tasks/${s.task_id}`,
      });
    }
  }
  const recentActivities = activities
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 5);

  const summaryCards = [
    {
      label: "Available",
      count: availableTasks.length,
      href: "/tasks",
      icon: ListTodo,
      tone: "text-aegean bg-aegean-tint",
    },
    {
      label: "In progress",
      count: inProgressSubs.length,
      href: "/my-tasks?tab=in_progress",
      icon: PlayCircle,
      tone: "text-blue-700 bg-blue-50",
    },
    {
      label: "In review",
      count: inReviewSubs.length,
      href: "/my-tasks?tab=in_review",
      icon: FileClock,
      tone: "text-attention-text bg-attention-bg",
    },
    {
      label: "Approved",
      count: approvedCount,
      href: "/my-tasks?tab=approved",
      icon: CheckCircle2,
      tone: "text-success bg-success-tint",
    },
    {
      label: "Rejected",
      count: rejectedSubs.length,
      href: "/my-tasks?tab=rejected",
      icon: XCircle,
      tone: "text-error-text bg-error-tint",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Balance Summary */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-7">
          <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-[14px] text-muted-text">
            Pick a task, submit proof, and earn coins straight to your wallet.
          </p>
        </div>

        <Card className="flex flex-wrap items-center justify-between gap-4 border-[#D49B06] bg-gradient-to-br from-[#FDE68A] via-[#FACC15] to-[#EAB308] p-5 text-[#231900] shadow-sm lg:col-span-5">
          <div>
            <p className="text-[12px] font-semibold text-[#3B2B00]">Coin balance</p>
            <p className="mt-0.5 text-[30px] font-bold leading-none text-[#1F1600] tabular-nums">
              {formatCoins(balance)}
            </p>
            <p className="mt-1.5 text-[12px] font-medium text-[#3B2B00]/90">
              +{formatCoins(earnedThisMonth)} earned this month
            </p>
          </div>
          <Button asChild className="min-h-[44px] bg-[#231900] font-semibold text-[#FDE68A] hover:bg-[#3B2B00]">
            <Link href="/wallet">
              <Coins className="h-4 w-4" aria-hidden="true" />
              View wallet
            </Link>
          </Button>
        </Card>
      </div>

      {/* First visit: How it works */}
      {isFirstVisit && (
        <Card className="border-aegean/30 bg-aegean-tint/40 p-5">
          <h2 className="text-[15px] font-semibold text-ink">How it works</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: ClipboardList, title: "1. Choose task", desc: "Pick an open task with clear steps." },
              { icon: Send, title: "2. Submit proof", desc: "Share your response or optional image." },
              { icon: ShieldCheck, title: "3. Admin reviews", desc: "We verify your submission." },
              { icon: Coins, title: "4. Get coins", desc: "Coins land in your wallet." },
            ].map((step) => (
              <div key={step.title} className="rounded-[10px] border border-border-subtle bg-surface p-3.5">
                <step.icon className="h-4 w-4 text-aegean" aria-hidden="true" />
                <p className="mt-2 text-[14px] font-semibold text-ink">{step.title}</p>
                <p className="mt-0.5 text-[12px] text-muted-text">{step.desc}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 5 Clickable status cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {summaryCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="group rounded-[12px] focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
            >
              <Card className="flex h-full flex-col gap-2.5 p-4 transition-colors group-hover:border-aegean">
                <span
                  aria-hidden="true"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] ${item.tone}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <p className="text-[26px] font-bold leading-none text-ink tabular-nums">
                  {item.count}
                </p>
                <p className="text-[13px] font-medium text-muted-text">{item.label}</p>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Needs attention: rejected tasks */}
      {rejectedSubs.length > 0 && (
        <div className="rounded-[12px] border border-error-text/25 bg-error-tint p-4 sm:p-5">
          <h2 className="text-[14px] font-semibold text-error-text">Needs attention</h2>
          <div className="mt-3 divide-y divide-error-text/15">
            {rejectedSubs.slice(0, 3).map((sub) => {
              const t = taskMap.get(sub.task_id);
              return (
                <div
                  key={sub.id}
                  className="flex flex-col gap-2.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">
                      {t?.title || "Task"}
                    </p>
                    <p className="text-[13px] text-error-text">
                      {sub.reject_reason || "Proof did not meet requirements."}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="cta" className="min-h-[40px] shrink-0 self-start sm:self-auto">
                    <Link href={`/tasks/${sub.task_id}`}>Resubmit</Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Continue where you left off */}
      {inProgressSubs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-[18px]">Continue where you left off</CardTitle>
            <CardDescription>
              You have {inProgressSubs.length} started {pluralize(inProgressSubs.length, "task")}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {inProgressSubs.slice(0, 3).map((sub) => {
              const t = taskMap.get(sub.task_id);
              return (
                <div
                  key={sub.id}
                  className="flex flex-col gap-3 rounded-[10px] border border-border-subtle bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <SubmissionStatusBadge status={sub.status as SubmissionStatus} />
                      {t && (
                        <span className="text-[12px] font-semibold text-scarlet tabular-nums">
                          +{formatCoins(t.coin_reward)} coins
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-[15px] font-semibold text-ink">
                      {t?.title || "Task"}
                    </p>
                  </div>
                  <Button asChild size="sm" variant="primary" className="min-h-[40px] shrink-0 self-start sm:self-auto">
                    <Link href={`/tasks/${sub.task_id}`}>Continue</Link>
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* 2 Columns: 3 Recommended tasks + 5 Recent activities */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
            <div>
              <CardTitle className="text-[18px]">Recommended tasks</CardTitle>
              <CardDescription>Open tasks you can start right now.</CardDescription>
            </div>
            <Link
              href="/tasks"
              className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-aegean hover:underline"
            >
              Browse all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {recommendedTasks.length === 0 ? (
              <div className="rounded-[10px] border border-dashed border-border-subtle py-8 text-center">
                <p className="text-[14px] font-medium text-ink">No new tasks right now</p>
                <p className="mt-1 text-[13px] text-muted-text">
                  Check back soon for more ways to earn coins.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recommendedTasks.map((task) => {
                  const categoryName = catMap.get(task.category_id) || "General";
                  const slotsLeft = Math.max(
                    0,
                    task.max_completions - (takenCountMap.get(task.id) || 0)
                  );
                  return (
                    <Link
                      key={task.id}
                      href={`/tasks/${task.id}`}
                      className="group flex flex-col overflow-hidden rounded-[12px] border border-border-subtle bg-surface transition-colors hover:border-aegean focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                    >
                      <div className="h-28 w-full overflow-hidden border-b border-border-subtle bg-background">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={task.image_path || categoryImageFallback(categoryName)}
                          alt={task.title}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="flex flex-1 flex-col p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="neutral" className="text-[11px]">
                            {categoryName}
                          </Badge>
                          <span className="text-[12px] font-bold text-scarlet tabular-nums">
                            +{formatCoins(task.coin_reward)}
                          </span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-[14px] font-semibold text-ink group-hover:text-aegean">
                          {task.title}
                        </p>
                        <p className="mt-auto pt-2 flex items-center gap-1 text-[11px] text-muted-text">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {slotsLeft} {pluralize(slotsLeft, "slot")} · {formatDate(task.ends_at)}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-[18px]">Recent activity</CardTitle>
            <CardDescription>Your latest task updates.</CardDescription>
          </CardHeader>
          <CardContent>
            {recentActivities.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted-text">
                No activity yet. Start your first task to see updates here.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {recentActivities.map((act) => (
                  <li key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                    <Link
                      href={act.href}
                      className="block rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                    >
                      <p className="truncate text-[13px] font-medium text-ink hover:text-aegean">
                        {act.title}
                      </p>
                      <p className="text-[12px] text-muted-text">
                        {act.meta} · {formatDateTime(act.at)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
