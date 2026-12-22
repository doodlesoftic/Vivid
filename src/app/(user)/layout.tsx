import { PortalLogoutShell } from "@/components/shared/portal-logout-shell";
import { RealtimeRefresher } from "@/components/shared/realtime-refresher";
import { requireApprovedUser } from "@/lib/auth";
import { USER_NAV_ITEMS } from "@/lib/constants";

export default async function UserPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireApprovedUser();

  return (
    <PortalLogoutShell
      items={USER_NAV_ITEMS}
      portalLabel="User Portal"
      userName={user.fullName}
      userMeta={user.email}
    >
      <RealtimeRefresher tables={["tasks", "task_submissions", "wallet_transactions", "notifications"]} />
      {children}
    </PortalLogoutShell>
  );
}
