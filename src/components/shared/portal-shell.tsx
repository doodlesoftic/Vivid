"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  FileCheck,
  History,
  Home,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Tags,
  User,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/constants";

const ICONS: Record<NavItem["iconName"], React.ComponentType<{ className?: string }>> = {
  home: Home,
  "list-todo": ListTodo,
  "check-circle": CheckCircle2,
  "x-circle": XCircle,
  "clipboard-check": ClipboardCheck,
  wallet: Wallet,
  bell: Bell,
  user: User,
  "layout-dashboard": LayoutDashboard,
  users: Users,
  "file-check": FileCheck,
  tags: Tags,
  history: History,
};

interface PortalShellProps {
  items: NavItem[];
  portalLabel: string;
  userName?: string;
  userMeta?: string;
  unreadCount?: number;
  onLogout?: () => void;
  children: React.ReactNode;
}

export function PortalShell({
  items,
  portalLabel,
  userName,
  userMeta,
  unreadCount = 0,
  onLogout,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const mobilePrimary = items.filter((item) => item.mobilePrimary).slice(0, 4);

  const isActive = (href: string) => {
    if (href === "/dashboard" || href === "/admin" || href === "/") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop fixed blue sidebar */}
      <aside
        aria-label={`${portalLabel} navigation`}
        className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col bg-aegean text-linen md:flex"
      >
        <div className="flex h-[72px] items-center justify-between border-b border-surface/12 px-6">
          <BrandLogo tone="light" />
        </div>
        <div className="px-6 pt-6 pb-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-linen/65">
            {portalLabel}
          </p>
        </div>
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3.5 py-2">
          {items.map((item) => {
            const Icon = ICONS[item.iconName];
            const active = isActive(item.href);
            const showBadge = item.iconName === "bell" && unreadCount > 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-[12px] px-4 py-3 text-[14px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-linen",
                  active
                    ? "bg-surface text-aegean shadow-soft font-bold"
                    : "text-linen/88 hover:bg-surface/12 hover:text-linen"
                )}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {showBadge && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-scarlet px-1.5 text-[11px] font-bold text-linen tabular-nums">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {(userName || onLogout) && (
          <div className="border-t border-surface/15 p-4">
            {userName && (
              <div className="mb-3 px-2">
                <p className="truncate text-[14px] font-bold text-linen">{userName}</p>
                {userMeta && <p className="truncate text-[12px] text-linen/75">{userMeta}</p>}
              </div>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] font-medium text-linen/90 transition-colors hover:bg-surface/12 hover:text-linen focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-linen"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                Log out
              </button>
            )}
          </div>
        )}
      </aside>

      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between bg-aegean px-4 text-linen md:hidden">
        <BrandLogo tone="light" />
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-medium text-linen/80">{portalLabel}</span>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-linen hover:bg-surface/15 focus-visible:outline-2 focus-visible:outline-linen"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile slide-over drawer */}
      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/50 md:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-aegean text-linen shadow-lifted focus:outline-none md:hidden">
            <div className="flex h-14 items-center justify-between border-b border-surface/15 px-5">
              <DialogPrimitive.Title className="text-[16px] font-bold text-linen">
                {portalLabel} Menu
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-linen hover:bg-surface/15 focus-visible:outline-2 focus-visible:outline-linen"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {items.map((item) => {
                const Icon = ICONS[item.iconName];
                const active = isActive(item.href);
                const showBadge = item.iconName === "bell" && unreadCount > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-[10px] px-3.5 py-2.5 text-[14px] font-medium transition-colors",
                      active
                        ? "bg-surface text-aegean"
                        : "text-linen/90 hover:bg-surface/12 hover:text-linen"
                    )}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {showBadge && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-scarlet px-1.5 text-[11px] font-bold text-linen tabular-nums">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            {(userName || onLogout) && (
              <div className="border-t border-surface/15 p-4">
                {userName && (
                  <div className="mb-3 px-2">
                    <p className="truncate text-[14px] font-bold text-linen">{userName}</p>
                    {userMeta && <p className="truncate text-[12px] text-linen/75">{userMeta}</p>}
                  </div>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] font-medium text-linen/90 hover:bg-surface/12"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Log out
                  </button>
                )}
              </div>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Main content */}
      <main className="min-w-0 flex-1 pt-14 pb-20 md:ml-[264px] md:pt-0 md:pb-0">
        <div className="mx-auto w-full max-w-[1220px] px-4 py-6 sm:px-6 md:px-10 md:py-9">
          {children}
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border-subtle bg-surface px-1 md:hidden"
      >
        {mobilePrimary.map((item) => {
          const Icon = ICONS[item.iconName];
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] py-1.5 text-[11px] font-medium transition-colors",
                active ? "text-aegean" : "text-muted-text hover:text-ink"
              )}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="More navigation items"
          className="flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] py-1.5 text-[11px] font-medium text-muted-text hover:text-ink"
        >
          <Menu className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
