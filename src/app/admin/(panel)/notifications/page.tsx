import { NotificationsList } from "@/components/shared/notifications-list";
import { requireAdminUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminNotificationsPage() {
  const admin = await requireAdminUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("notifications")
    .select("id, title, body, is_read, created_at")
    .eq("user_id", admin.id)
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
      description="Notifications for new user signups, started tasks, submitted proofs, and cancellations."
    />
  );
}
