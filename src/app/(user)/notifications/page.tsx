import { NotificationsList } from "@/components/shared/notifications-list";
import { requireApprovedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function UserNotificationsPage() {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("id, title, body, is_read, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const items = (data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    isRead: n.is_read,
    createdAt: n.created_at,
  }));

  return (
    <NotificationsList
      items={items}
      description="Stay updated on new tasks, approvals, rejections, and wallet credits."
    />
  );
}
