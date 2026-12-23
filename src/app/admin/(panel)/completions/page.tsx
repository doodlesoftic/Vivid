import {
  CompletionsManager,
  type ReviewQueueItem,
} from "@/components/admin/completions-manager";
import type { SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default async function AdminCompletionsPage() {
  const supabase = await createClient();

  const [{ data: subs }, { data: tasks }, { data: profiles }] = await Promise.all([
    supabase
      .from("task_submissions")
      .select("*")
      .order("submitted_at", { ascending: true, nullsFirst: false }),
    supabase.from("tasks").select("id, title, coin_reward"),
    supabase.from("profiles").select("id, full_name, email, upi_id"),
  ]);

  const taskMap = new Map((tasks ?? []).map((t) => [t.id, t]));
  const userMap = new Map((profiles ?? []).map((u) => [u.id, u]));

  const items: ReviewQueueItem[] = (subs ?? []).map((s) => {
    const task = taskMap.get(s.task_id);
    const user = userMap.get(s.user_id);
    return {
      id: s.id,
      taskTitle: task?.title || "Task",
      coinReward: task?.coin_reward || 0,
      userName: user?.full_name || "User",
      userEmail: user?.email || "",
      userUpiId: user?.upi_id || null,
      status: s.status as SubmissionStatus,
      proofPath: s.proof_path,
      proofText: s.proof_text,
      rejectReason: s.reject_reason,
      submittedAt: s.submitted_at,
      reviewedAt: s.reviewed_at,
    };
  });

  return <CompletionsManager items={items} />;
}
