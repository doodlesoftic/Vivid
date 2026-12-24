import {
  UserHomeClient,
  type HomeActivityItem,
  type HomeTaskCard,
} from "@/components/user/user-home-client";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback } from "@/lib/types";

export default async function UserHomePage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [tasksRes, categoriesRes, mySubsRes, takenSlotsRes, txnsRes] =
    await Promise.all([
      supabase
        .from("tasks")
        .select(
          "id, title, short_description, image_path, category_id, coin_reward, ends_at, max_completions, status"
        )
        .eq("status", "published")
        .order("created_at", { ascending: false }),
      supabase.from("categories").select("id, name"),
      supabase
        .from("task_submissions")
        .select("id, task_id, status, reject_reason, started_at, submitted_at, reviewed_at")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false }),
      supabase.rpc("get_task_taken_slots"),
      supabase
        .from("wallet_transactions")
        .select("id, submission_id, amount, type, note, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
    ]);

  const initialError =
    tasksRes.error?.message ||
    categoriesRes.error?.message ||
    mySubsRes.error?.message ||
    takenSlotsRes.error?.message ||
    txnsRes.error?.message ||
    null;

  const tasksData = tasksRes.data ?? [];
  const categoriesData = categoriesRes.data ?? [];
  const mySubs = mySubsRes.data ?? [];
  const txns = txnsRes.data ?? [];

  const catMap = new Map(categoriesData.map((c) => [c.id, c.name]));
  const taskMap = new Map(tasksData.map((t) => [t.id, t]));
  const mySubMap = new Map(mySubs.map((s) => [s.task_id, s]));

  const takenCountMap = new Map<string, number>();
  for (const row of (takenSlotsRes.data as Array<{ task_id: string; taken_count: number }> | null) ??
    []) {
    takenCountMap.set(row.task_id, Number(row.taken_count || 0));
  }

  const balance = txns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const now = new Date();
  const monthStartMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const earnedThisMonth = txns
    .filter((t) => Number(t.amount || 0) > 0 && new Date(t.created_at).getTime() >= monthStartMs)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const availableTasks = tasksData.filter((t) => {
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
  const completedCount =
    mySubs.filter((s) => s.status === "completed").length + unlinkedRewardsCount;

  const threeDaysMs = 3 * 86400000;
  const recommendedTasks: HomeTaskCard[] = availableTasks
    .filter((t) => !mySubMap.has(t.id))
    .slice(0, 3)
    .map((task) => {
      const categoryName = catMap.get(task.category_id) || "General";
      const slotsLeft = Math.max(
        0,
        task.max_completions - (takenCountMap.get(task.id) || 0)
      );
      const endsMs = new Date(task.ends_at).getTime();
      return {
        id: task.id,
        title: task.title,
        imagePath: task.image_path || categoryImageFallback(categoryName),
        categoryName,
        coinReward: task.coin_reward,
        slotsLeft,
        endsAt: task.ends_at,
        endsSoon: endsMs - now.getTime() <= threeDaysMs,
      };
    });

  const activities: HomeActivityItem[] = [];
  for (const s of mySubs) {
    const t = taskMap.get(s.task_id);
    const title = t?.title || "Task";
    if (s.reviewed_at && s.status === "completed") {
      activities.push({
        id: `done-${s.id}`,
        kind: "completed",
        title,
        coins: t?.coin_reward ?? null,
        timestamp: s.reviewed_at,
        href: `/tasks/${s.task_id}`,
      });
    } else if (s.reviewed_at && s.status === "rejected") {
      activities.push({
        id: `rej-${s.id}`,
        kind: "rejected",
        title,
        coins: null,
        timestamp: s.reviewed_at,
        href: `/tasks/${s.task_id}`,
      });
    } else if (s.submitted_at && s.status === "under_review") {
      activities.push({
        id: `rev-${s.id}`,
        kind: "in_review",
        title,
        coins: null,
        timestamp: s.submitted_at,
        href: `/tasks/${s.task_id}`,
      });
    } else if (s.submitted_at) {
      activities.push({
        id: `sub-${s.id}`,
        kind: "submitted",
        title,
        coins: null,
        timestamp: s.submitted_at,
        href: `/tasks/${s.task_id}`,
      });
    }
  }

  const recentActivities = activities
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5);

  const firstName = (user.fullName || "there").trim().split(/\s+/)[0];

  return (
    <UserHomeClient
      firstName={firstName}
      balance={balance}
      earnedThisMonth={earnedThisMonth}
      counts={{
        available: availableTasks.length,
        inProgress: inProgressSubs.length,
        inReview: inReviewSubs.length,
        completed: completedCount,
        rejected: rejectedSubs.length,
      }}
      firstInProgressTaskId={inProgressSubs[0]?.task_id ?? null}
      recommendedTasks={recommendedTasks}
      recentActivities={recentActivities}
      showNewUserSteps={balance === 0 && mySubs.length === 0}
      initialError={initialError}
    />
  );
}
