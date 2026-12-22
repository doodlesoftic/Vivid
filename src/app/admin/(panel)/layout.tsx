import { PortalLogoutShell } from "@/components/shared/portal-logout-shell";
import { RealtimeRefresher } from "@/components/shared/realtime-refresher";
import { requireAdminUser } from "@/lib/auth";
import { ADMIN_NAV_ITEMS } from "@/lib/constants";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminUser();

  return (
    <PortalLogoutShell
      items={ADMIN_NAV_ITEMS}
      portalLabel="Admin Portal"
      userName={admin.fullName}
      userMeta={admin.email}
    >
      <RealtimeRefresher tables={["profiles", "tasks", "task_submissions", "wallet_transactions"]} />
      {children}
    </PortalLogoutShell>
  );
}
