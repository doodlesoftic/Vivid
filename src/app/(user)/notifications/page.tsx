import { Suspense } from "react";
import { UserNotificationsClient } from "@/components/user/user-notifications-client";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function UserNotificationsPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("notifications")
    .select("id, title, body, is_read, created_at")
    .eq("user_id", user.id)
    .or(
      "title.ilike.%coin%,title.ilike.%reward%,title.ilike.%proof%,title.ilike.%withdrawal%,title.ilike.%new task%"
    )
    .not("title", "ilike", "%deleted%")
    .not("title", "ilike", "%removed%")
    .order("created_at", { ascending: false })
    .limit(100);

  const items = (data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    isRead: n.is_read,
    createdAt: n.created_at,
  }));

  const serverNowMs = new Date().getTime();

  return (
    <Suspense>
      <UserNotificationsClient
        items={items}
        initialError={error?.message || null}
        serverNowMs={serverNowMs}
      />
    </Suspense>
  );
}
