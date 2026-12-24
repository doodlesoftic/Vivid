import { Suspense } from "react";
import {
  MyTasksClient,
  type MyTaskRowItem,
  type MyTaskTabKey,
} from "@/components/user/my-tasks-client";
import { requireApprovedUser } from "@/lib/auth";
import type { SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback } from "@/lib/types";

export default async function MyTasksPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await requireApprovedUser();
  const { tab: rawTab } = await searchParams;
  const defaultTab: MyTaskTabKey =
    rawTab === "in_progress" || rawTab === "in_review" || rawTab === "rejected"
      ? rawTab
      : rawTab === "completed" || rawTab === "approved"
        ? "completed"
        : "completed";

  const supabase = await createClient();

  const [subsRes, rewardTxnsRes, catsRes] = await Promise.all([
    supabase
      .from("task_submissions")
      .select(
        "id, task_id, status, proof_path, proof_text, reject_reason, started_at, submitted_at, reviewed_at"
      )
      .eq("user_id", user.id)
      .order("started_at", { ascending: false }),
    supabase
      .from("wallet_transactions")
      .select("id, submission_id, amount, note, created_at")
      .eq("user_id", user.id)
      .eq("type", "task_reward")
      .gt("amount", 0)
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name"),
  ]);

  const initialError =
    subsRes.error?.message || rewardTxnsRes.error?.message || catsRes.error?.message || null;

  const subs = subsRes.data ?? [];
  const rewardTxns = rewardTxnsRes.data ?? [];
  const catMap = new Map((catsRes.data ?? []).map((c) => [c.id, c.name]));

  const taskIds = Array.from(new Set(subs.map((s) => s.task_id)));
  const tasksRes = taskIds.length
    ? await supabase
        .from("tasks")
        .select("id, title, short_description, category_id, image_path, task_url, coin_reward, ends_at, status")
        .in("id", taskIds)
    : {
        data: [] as Array<{
          id: string;
          title: string;
          short_description: string;
          category_id: string;
          image_path: string | null;
          task_url: string | null;
          coin_reward: number;
          ends_at: string;
          status: string;
        }>,
        error: null,
      };

  const taskMap = new Map((tasksRes.data ?? []).map((t) => [t.id, t]));
  const subTxnMap = new Map(
    rewardTxns
      .filter((t) => t.submission_id)
      .map((t) => [t.submission_id as string, { amount: Number(t.amount || 0), createdAt: t.created_at }])
  );

  const serverNowMs = new Date().getTime();
  const nowDate = new Date(serverNowMs);
  const monthStartMs = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();

  const activeRows: MyTaskRowItem[] = subs.map((s) => {
    const t = taskMap.get(s.task_id);
    const status = s.status as SubmissionStatus;
    const txn = subTxnMap.get(s.id);
    const categoryName = t ? catMap.get(t.category_id) || "General" : "General";
    const isTaskClosed =
      !t ||
      t.status !== "published" ||
      (status !== "completed" && new Date(t.ends_at).getTime() <= serverNowMs);
    const canResubmit =
      Boolean(t) &&
      t?.status === "published" &&
      new Date(t.ends_at).getTime() > serverNowMs;

    const activityDate =
      status === "completed"
        ? s.reviewed_at || txn?.createdAt || s.started_at
        : status === "under_review"
          ? s.submitted_at || s.started_at
          : status === "rejected"
            ? s.reviewed_at || s.submitted_at || s.started_at
            : s.started_at;

    return {
      id: s.id,
      taskId: s.task_id,
      status,
      title: t?.title || "Task",
      shortDescription: t?.short_description || "",
      categoryName,
      imagePath: t?.image_path || (t ? categoryImageFallback(categoryName) : null),
      taskUrl: t?.task_url || null,
      coins: status === "completed" ? (txn?.amount ?? Number(t?.coin_reward || 0)) : Number(t?.coin_reward || 0),
      activityDate,
      startedAt: s.started_at,
      submittedAt: s.submitted_at,
      reviewedAt: s.reviewed_at,
      coinsAddedAt: txn?.createdAt || null,
      endsAt: t?.ends_at || null,
      proofPath: s.proof_path || null,
      proofText: s.proof_text || null,
      rejectReason: s.reject_reason || null,
      isTaskClosed: status === "completed" ? (!t || t.status !== "published") : isTaskClosed,
      canResubmit,
    };
  });

  const historicalRows: MyTaskRowItem[] = rewardTxns
    .filter((t) => !t.submission_id)
    .map((t) => ({
      id: `txn-${t.id}`,
      taskId: null,
      status: "completed",
      title:
        (t.note || "Task reward").replace(/^Reward for approved task:\s*/i, "").trim() ||
        "Completed task",
      shortDescription: "",
      categoryName: "Archived",
      imagePath: null,
      taskUrl: null,
      coins: Number(t.amount || 0),
      activityDate: t.created_at,
      startedAt: null,
      submittedAt: null,
      reviewedAt: t.created_at,
      coinsAddedAt: t.created_at,
      endsAt: null,
      proofPath: null,
      proofText: null,
      rejectReason: null,
      isTaskClosed: true,
      canResubmit: false,
    }));

  const items = [...activeRows, ...historicalRows];

  // Real summary figures
  const totalCoinsEarned = rewardTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const earnedThisMonth = rewardTxns
    .filter((t) => new Date(t.created_at).getTime() >= monthStartMs)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const pendingCoins = activeRows
    .filter((r) => r.status === "under_review")
    .reduce((sum, r) => sum + r.coins, 0);

  const categories = Array.from(new Set(items.map((i) => i.categoryName))).sort();

  return (
    <Suspense>
      <MyTasksClient
        items={items}
        categories={categories}
        totalCoinsEarned={totalCoinsEarned}
        earnedThisMonth={earnedThisMonth}
        pendingCoins={pendingCoins}
        defaultTab={defaultTab}
        initialError={initialError || tasksRes.error?.message || null}
        serverNowMs={serverNowMs}
      />
    </Suspense>
  );
}
