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

  const isActive = (href: string) => {
    if (href === "/dashboard" || href === "/admin" || href === "/") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Horizontal Top Navigation Bar (Desktop + Tablet + Mobile) */}
      <header className="sticky top-0 z-30 border-b border-white/15 bg-aegean text-white shadow-soft">
        <div className="mx-auto flex h-[72px] w-full max-w-[1280px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo */}
          <div className="flex shrink-0 items-center gap-3.5">
            <Link
              href={items[0]?.href || "/"}
              className="flex items-center rounded-[10px] py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <BrandLogo tone="light" compact className="[&_img]:h-11" />
            </Link>
            <span className="hidden rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white lg:inline-flex">
              {portalLabel}
            </span>
          </div>

          {/* Center: Horizontal Navigation Menu */}
          <nav
            aria-label={`${portalLabel} navigation`}
            className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 py-1 md:flex"
          >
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
                    "inline-flex shrink-0 items-center gap-2 rounded-[10px] px-3.5 py-2 text-[14px] font-semibold leading-none transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
                    active
                      ? "bg-scarlet text-white shadow-soft font-bold"
                      : "text-white/90 hover:bg-white/15 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{item.label}</span>
                  {showBadge && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold leading-none text-ink tabular-nums">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: User & Logout / Mobile menu button */}
          <div className="flex shrink-0 items-center gap-3.5">
            {userName && (
              <div className="hidden text-right leading-snug xl:block">
                <p className="truncate text-[13px] font-bold text-white">{userName}</p>
                {userMeta && <p className="truncate text-[11px] text-white/80">{userMeta}</p>}
              </div>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="hidden h-9 items-center gap-1.5 rounded-[10px] border border-white/25 bg-white/12 px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-white/22 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 md:inline-flex"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Log out</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-white hover:bg-white/15 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mobile horizontal scrollable tab strip */}
        <nav
          aria-label={`${portalLabel} mobile navigation`}
          className="flex items-center gap-1.5 overflow-x-auto border-t border-white/15 px-3 py-2 md:hidden"
        >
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
                  "inline-flex shrink-0 items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors",
                  active
                    ? "bg-scarlet text-white font-bold"
                    : "text-white/90 hover:bg-white/15 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {showBadge && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-ink tabular-nums">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Mobile slide-over menu drawer */}
      <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/50 md:hidden" />
          <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-aegean text-white shadow-lifted focus:outline-none md:hidden">
            <div className="flex h-16 items-center justify-between border-b border-white/15 px-5">
              <DialogPrimitive.Title className="text-[16px] font-bold text-white">
                {portalLabel}
              </DialogPrimitive.Title>
              <DialogPrimitive.Close
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] text-white hover:bg-white/15"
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
                      "flex items-center justify-between gap-3 rounded-[10px] px-3.5 py-2.5 text-[14px] font-semibold transition-colors",
                      active
                        ? "bg-scarlet text-white font-bold"
                        : "text-white/90 hover:bg-white/15 hover:text-white"
                    )}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {showBadge && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-ink tabular-nums">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            {(userName || onLogout) && (
              <div className="border-t border-white/15 p-4">
                {userName && (
                  <div className="mb-3 px-2">
                    <p className="truncate text-[14px] font-bold text-white">{userName}</p>
                    {userMeta && <p className="truncate text-[12px] text-white/80">{userMeta}</p>}
                  </div>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-[14px] font-semibold text-white/90 hover:bg-white/15"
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

      {/* Main Content */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
