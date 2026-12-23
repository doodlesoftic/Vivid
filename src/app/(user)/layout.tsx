import { PortalLogoutShell } from "@/components/shared/portal-logout-shell";
import { RealtimeRefresher } from "@/components/shared/realtime-refresher";
import { requireApprovedUser } from "@/lib/auth";
import { USER_NAV_ITEMS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default async function UserPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireApprovedUser();
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("is_read", false);

  return (
    <PortalLogoutShell
      items={USER_NAV_ITEMS}
      portalLabel="User Portal"
      userName={user.fullName}
      userMeta={user.email}
      unreadCount={unreadCount || 0}
    >
      <RealtimeRefresher
        userId={user.id}
        tables={["tasks", "task_submissions", "wallet_transactions", "notifications"]}
      />
      {children}
    </PortalLogoutShell>
  );
}
