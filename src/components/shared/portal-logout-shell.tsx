"use client";

import { logoutAction } from "@/app/actions/auth";
import { PortalShell } from "@/components/shared/portal-shell";
import type { NavItem } from "@/lib/constants";

export function PortalLogoutShell({
  items,
  portalLabel,
  userName,
  userMeta,
  children,
}: {
  items: NavItem[];
  portalLabel: string;
  userName: string;
  userMeta: string;
  children: React.ReactNode;
}) {
  return (
    <PortalShell
      items={items}
      portalLabel={portalLabel}
      userName={userName}
      userMeta={userMeta}
      onLogout={() => {
        void logoutAction();
      }}
    >
      {children}
    </PortalShell>
  );
}
