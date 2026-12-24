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

  const [{ count: unreadCount }, { data: txns }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_read", false)
      .or(
        "title.ilike.%coin%,title.ilike.%reward%,title.ilike.%proof%,title.ilike.%withdrawal%,title.ilike.%new task%"
      )
      .not("title", "ilike", "%deleted%")
      .not("title", "ilike", "%removed%"),
    supabase
      .from("wallet_transactions")
      .select("amount")
      .eq("user_id", user.id),
  ]);

  const coinBalance = (txns ?? []).reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return (
    <PortalLogoutShell
      items={USER_NAV_ITEMS}
      portalLabel="User portal"
      userName={user.fullName}
      userMeta={user.email}
      unreadCount={unreadCount || 0}
      coinBalance={coinBalance}
      showUserChrome={true}
    >
      <RealtimeRefresher
        userId={user.id}
        awardsOnly={true}
        tables={["tasks", "task_submissions", "wallet_transactions", "notifications"]}
      />
      {children}
    </PortalLogoutShell>
  );
}
