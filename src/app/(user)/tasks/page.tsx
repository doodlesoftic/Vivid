import { TasksBrowser, type UserTaskCardItem } from "@/components/user/tasks-browser";
import { requireApprovedUser } from "@/lib/auth";
import type { SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { categoryImageFallback } from "@/lib/types";

export default async function UserTasksPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const [
    { data: tasksData },
    { data: categoriesData },
    { data: mySubsData },
    { data: takenSubsData },
    { data: reviewSetting },
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name"),
    supabase
      .from("task_submissions")
      .select("task_id, status")
      .eq("user_id", user.id),
    supabase
      .from("task_submissions")
      .select("task_id")
      .in("status", ["under_review", "completed"]),
    supabase
      .from("app_settings")
      .select("value")
      .eq("key", "google_review_url")
      .maybeSingle(),
  ]);

  const catMap = new Map((categoriesData ?? []).map((c) => [c.id, c.name]));
  const mySubMap = new Map(
    (mySubsData ?? []).map((s) => [s.task_id, s.status as SubmissionStatus])
  );
  const completedCountMap = new Map<string, number>();
  for (const row of takenSubsData ?? []) {
    completedCountMap.set(row.task_id, (completedCountMap.get(row.task_id) || 0) + 1);
  }

  const items: UserTaskCardItem[] = (tasksData ?? [])
    .filter((t) => mySubMap.get(t.id) !== "completed")
    .map((t) => {
      const categoryName = catMap.get(t.category_id) || "General";
      const completed = completedCountMap.get(t.id) || 0;
      return {
        id: t.id,
        title: t.title,
        imagePath: t.image_path || categoryImageFallback(categoryName),
        shortDescription: t.short_description,
        categoryName,
        coinReward: t.coin_reward,
        endsAt: t.ends_at,
        slotsLeft: Math.max(0, t.max_completions - completed),
        proofType: t.proof_type,
        myStatus: mySubMap.get(t.id) ?? null,
      };
    });

  const categories = Array.from(new Set(items.map((t) => t.categoryName)));
  const googleReviewUrl = (reviewSetting?.value || "").trim();

  return (
    <div className="space-y-6">
      <TasksBrowser tasks={items} categories={categories} />
      {googleReviewUrl && (
        <div className="flex flex-col gap-3 rounded-[16px] border border-border-subtle bg-aegean-tint/60 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[15px] font-bold text-ink">Share your experience on Google</p>
            <p className="text-[13px] text-muted-text">
              Optional feedback for members who have used our service. No reward or proof required.
            </p>
          </div>
          <a
            href={googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center rounded-[12px] border-[1.5px] border-aegean bg-surface px-4 py-2 text-[14px] font-semibold text-aegean-dark transition-colors hover:bg-aegean-tint"
          >
            Share your experience on Google
          </a>
        </div>
      )}
    </div>
  );
}
