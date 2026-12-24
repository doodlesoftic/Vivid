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
    .or("title.ilike.%coin%,title.ilike.%reward%,title.ilike.%proof approved%,title.ilike.%withdrawal%")
    .order("created_at", { ascending: false })
    .limit(50);

  const items = (data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    isRead: n.is_read,
    createdAt: n.created_at,
    href: "/wallet",
  }));

  return (
    <NotificationsList
      items={items}
      description="Your awards, coin credits, and approved reward notifications."
    />
  );
}
