import Link from "next/link";
import { ArrowRight, Clock, Coins, FileCheck, ListTodo, Users } from "lucide-react";
import { CompletionsChart } from "@/components/admin/completions-chart";
import { GoogleReviewSetting } from "@/components/admin/google-review-setting";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [
    { data: usersData },
    { data: tasksData },
    { data: subsData },
    { data: txnsData },
    { data: reviewSetting },
  ] = await Promise.all([
    supabase.from("profiles").select("id, status").eq("role", "user"),
    supabase.from("tasks").select("id, status"),
    supabase.from("task_submissions").select("id, status, reviewed_at"),
    supabase.from("wallet_transactions").select("amount").gt("amount", 0),
    supabase.from("app_settings").select("value").eq("key", "google_review_url").maybeSingle(),
  ]);

  const users = usersData ?? [];
  const pendingUsers = users.filter((u) => u.status === "pending");
  const publishedTasks = (tasksData ?? []).filter((t) => t.status === "published");
  const subs = subsData ?? [];
  const pendingProofs = subs.filter((s) => s.status === "under_review");
  const coinsIssued = (txnsData ?? []).reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const now = new Date();
  const chartData = Array.from({ length: 14 }).map((_, i) => {
    const day = new Date(now.getTime() - (13 - i) * 86400000);
    const key = day.toISOString().slice(0, 10);
    const count = subs.filter(
      (s) => s.status === "completed" && s.reviewed_at?.slice(0, 10) === key
    ).length;
    return {
      label: day.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      count,
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Dashboard"
        description="Monitor user approvals, active tasks, task completions, and coins issued in real time."
        actions={
          <Button asChild variant="cta">
            <Link href="/admin/tasks">Add task</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total users"
          value={users.length}
          href="/admin/users"
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Pending approvals"
          value={pendingUsers.length}
          href="/admin/users"
          tone={pendingUsers.length > 0 ? "accent" : "default"}
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Published tasks"
          value={publishedTasks.length}
          href="/admin/tasks"
          icon={<ListTodo className="h-5 w-5" />}
        />
        <StatCard
          label="Pending proofs"
          value={pendingProofs.length}
          href="/admin/completions"
          tone={pendingProofs.length > 0 ? "accent" : "default"}
          icon={<FileCheck className="h-5 w-5" />}
        />
        <StatCard
          label="Coins issued"
          value={coinsIssued}
          href="/admin/users"
          tone="primary"
          icon={<Coins className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Task completions (last 14 days)</CardTitle>
            <CardDescription>Approved submissions that credited coins to users.</CardDescription>
          </CardHeader>
          <CardContent>
            <CompletionsChart data={chartData} />
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
            <CardDescription>Jump directly to pending admin work.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-3">
            <Link
              href="/admin/users"
              className="vivid-card-interactive flex items-center justify-between rounded-[14px] border border-border-subtle bg-background/55 p-4 hover:border-aegean hover:bg-aegean-tint"
            >
              <div>
                <p className="text-[14px] font-bold text-ink">User approvals</p>
                <p className="text-[13px] text-muted-text">
                  {pendingUsers.length} pending user(s)
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-aegean-dark" aria-hidden="true" />
            </Link>

            <Link
              href="/admin/completions"
              className="vivid-card-interactive flex items-center justify-between rounded-[14px] border border-border-subtle bg-background/55 p-4 hover:border-aegean hover:bg-aegean-tint"
            >
              <div>
                <p className="text-[14px] font-bold text-ink">Task completions</p>
                <p className="text-[13px] text-muted-text">
                  {pendingProofs.length} proof(s) awaiting review
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-aegean-dark" aria-hidden="true" />
            </Link>

            <Link
              href="/admin/tasks"
              className="vivid-card-interactive flex items-center justify-between rounded-[14px] border border-border-subtle bg-background/55 p-4 hover:border-aegean hover:bg-aegean-tint"
            >
              <div>
                <p className="text-[14px] font-bold text-ink">Manage tasks</p>
                <p className="text-[13px] text-muted-text">
                  {publishedTasks.length} published task(s)
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-aegean-dark" aria-hidden="true" />
            </Link>

            <Link
              href="/admin/notifications"
              className="vivid-card-interactive flex items-center justify-between rounded-[14px] border border-border-subtle bg-background/55 p-4 hover:border-aegean hover:bg-aegean-tint"
            >
              <div>
                <p className="text-[14px] font-bold text-ink">Live alerts</p>
                <p className="text-[13px] text-muted-text">
                  New signups, starts &amp; cancellations
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-aegean-dark" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <GoogleReviewSetting initialUrl={reviewSetting?.value || ""} />
    </div>
  );
}
