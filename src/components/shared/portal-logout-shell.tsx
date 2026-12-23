"use client";

import { logoutAction } from "@/app/actions/auth";
import { PortalShell } from "@/components/shared/portal-shell";
import type { NavItem } from "@/lib/constants";

export function PortalLogoutShell({
  items,
  portalLabel,
  userName,
  userMeta,
  unreadCount = 0,
  coinBalance,
  showUserChrome = false,
  children,
}: {
  items: NavItem[];
  portalLabel: string;
  userName: string;
  userMeta: string;
  unreadCount?: number;
  coinBalance?: number;
  showUserChrome?: boolean;
  children: React.ReactNode;
}) {
  return (
    <PortalShell
      items={items}
      portalLabel={portalLabel}
      userName={userName}
      userMeta={userMeta}
      unreadCount={unreadCount}
      coinBalance={coinBalance}
      showUserChrome={showUserChrome}
      onLogout={() => {
        void logoutAction();
      }}
    >
      {children}
    </PortalShell>
  );
}
