import { PortalLogoutShell } from "@/components/shared/portal-logout-shell";
import { RealtimeRefresher } from "@/components/shared/realtime-refresher";
import { requireAdminUser } from "@/lib/auth";
import { ADMIN_NAV_ITEMS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/server";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminUser();
  const supabase = await createClient();

  const { count: unreadCount } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", admin.id)
    .eq("is_read", false);

  return (
    <PortalLogoutShell
      items={ADMIN_NAV_ITEMS}
      portalLabel="Admin Portal"
      userName={admin.fullName}
      userMeta={admin.email}
      unreadCount={unreadCount || 0}
    >
      <RealtimeRefresher
        userId={admin.id}
        tables={["profiles", "tasks", "task_submissions", "wallet_transactions", "notifications"]}
      />
      {children}
    </PortalLogoutShell>
  );
}
