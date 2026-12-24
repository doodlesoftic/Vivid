import { Suspense } from "react";
import {
  CompletionsManager,
  type ReviewQueueItem,
} from "@/components/admin/completions-manager";
import type { ProofType, SubmissionStatus } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";
import { normalizeInstructions } from "@/lib/types";

export default async function AdminCompletionsPage() {
  const supabase = await createClient();

  const [subsRes, tasksRes, profilesRes] = await Promise.all([
    supabase
      .from("task_submissions")
      .select(
        "id, task_id, user_id, status, proof_path, proof_text, reject_reason, started_at, submitted_at, reviewed_at, reviewed_by"
      )
      .order("submitted_at", { ascending: true, nullsFirst: false }),
    supabase
      .from("tasks")
      .select("id, title, coin_reward, proof_type, instructions"),
    supabase.from("profiles").select("id, full_name, email"),
  ]);

  const initialError =
    subsRes.error?.message || tasksRes.error?.message || profilesRes.error?.message || null;

  const subs = subsRes.data ?? [];
  const taskMap = new Map((tasksRes.data ?? []).map((t) => [t.id, t]));
  const userMap = new Map((profilesRes.data ?? []).map((u) => [u.id, u]));

  // Aggregate per-user approved/rejected counts & duplicate text/image counts
  const userCounts = new Map<string, { approved: number; rejected: number }>();
  const textFreq = new Map<string, number>();
  const imgFreq = new Map<string, number>();

  for (const s of subs) {
    const cur = userCounts.get(s.user_id) ?? { approved: 0, rejected: 0 };
    if (s.status === "completed") cur.approved += 1;
    if (s.status === "rejected") cur.rejected += 1;
    userCounts.set(s.user_id, cur);

    const normText = (s.proof_text || "").trim().toLowerCase();
    if (normText.length >= 6) textFreq.set(normText, (textFreq.get(normText) || 0) + 1);
    const normImg = (s.proof_path || "").trim();
    if (normImg) imgFreq.set(normImg, (imgFreq.get(normImg) || 0) + 1);
  }

  const items: ReviewQueueItem[] = subs.map((s) => {
    const task = taskMap.get(s.task_id);
    const user = userMap.get(s.user_id);
    const reviewer = s.reviewed_by ? userMap.get(s.reviewed_by) : null;
    const uc = userCounts.get(s.user_id) ?? { approved: 0, rejected: 0 };
    const normText = (s.proof_text || "").trim().toLowerCase();
    const normImg = (s.proof_path || "").trim();

    return {
      id: s.id,
      taskId: s.task_id,
      userId: s.user_id,
      taskTitle: task?.title || "Task",
      taskInstructions: task ? normalizeInstructions(task.instructions) : [],
      proofType: (task?.proof_type as ProofType) || "text",
      coinReward: Number(task?.coin_reward || 0),
      userName: user?.full_name || "User",
      userEmail: user?.email || "",
      userApprovedCount: uc.approved,
      userRejectedCount: uc.rejected,
      status: s.status as SubmissionStatus,
      proofPath: s.proof_path || null,
      proofText: s.proof_text || null,
      rejectReason: s.reject_reason || null,
      isDuplicateText: normText.length >= 6 && (textFreq.get(normText) || 0) > 1,
      isDuplicateImage: Boolean(normImg) && (imgFreq.get(normImg) || 0) > 1,
      submittedAt: s.submitted_at,
      reviewedAt: s.reviewed_at,
      reviewedByName: reviewer?.full_name || null,
    };
  });

  const serverNowMs = new Date().getTime();

  return (
    <Suspense>
      <CompletionsManager
        items={items}
        serverNowMs={serverNowMs}
        initialError={initialError}
      />
    </Suspense>
  );
}
