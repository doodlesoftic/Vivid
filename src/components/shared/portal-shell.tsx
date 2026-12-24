"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  FileCheck,
  HelpCircle,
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
import { cn, formatCoins } from "@/lib/utils";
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
  coinBalance?: number;
  showUserChrome?: boolean;
  onLogout?: () => void;
  children: React.ReactNode;
}

function getInitials(name?: string, email?: string): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function PortalShell({
  items,
  portalLabel,
  userName,
  userMeta,
  unreadCount = 0,
  coinBalance,
  showUserChrome = false,
  onLogout,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const avatarMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!avatarMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        avatarMenuRef.current &&
        !avatarMenuRef.current.contains(event.target as Node)
      ) {
        setAvatarMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAvatarMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [avatarMenuOpen]);

  const isActive = (href: string) => {
    if (href === "/home" || href === "/dashboard" || href === "/admin" || href === "/") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Horizontal Top Navigation Bar */}
      <header
        className={cn(
          "sticky top-0 z-30 border-b border-white/15 bg-aegean text-white transition-shadow duration-200",
          scrolled && "shadow-md"
        )}
      >
        <div className="mx-auto flex h-[68px] w-full max-w-[1216px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Brand Logo */}
          <div className="flex shrink-0 items-center">
            <Link
              href={items[0]?.href || "/"}
              className="flex items-center rounded-[8px] py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
            >
              <BrandLogo tone="light" compact className="[&_img]:h-9 [&_img]:w-auto" />
            </Link>
          </div>

          {/* Center: Horizontal Navigation Menu */}
          <nav
            aria-label={`${portalLabel} navigation`}
            className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex"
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
                    "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-[14px] font-medium leading-none transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90",
                    active
                      ? "bg-white text-aegean font-semibold"
                      : "text-white/90 hover:bg-white/15 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">{item.label}</span>
                  {showBadge && (
                    <span
                      className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#B42318] px-1.5 text-[11px] font-bold leading-none text-white tabular-nums"
                    >
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Coin balance chip + Avatar menu (User) OR Admin identity + Logout */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            {showUserChrome && typeof coinBalance === "number" && (
              <Link
                href="/wallet"
                aria-label={`Wallet balance: ${formatCoins(coinBalance)} coins`}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[13px] font-semibold text-white transition-colors hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
              >
                <Coins className="h-4 w-4 text-[#F4BE6B]" aria-hidden="true" />
                <span className="tabular-nums">{formatCoins(coinBalance)}</span>
              </Link>
            )}

            {showUserChrome ? (
              <div className="relative" ref={avatarMenuRef}>
                <button
                  type="button"
                  onClick={() => setAvatarMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={avatarMenuOpen}
                  aria-label="Open account menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white text-[13px] font-bold text-aegean transition-transform hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
                >
                  {getInitials(userName, userMeta)}
                </button>

                {avatarMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-[12px] border border-border-subtle bg-surface p-1.5 text-ink shadow-lifted"
                  >
                    {userName && (
                      <div className="border-b border-border-subtle px-3 py-2">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {userName}
                        </p>
                        {userMeta && (
                          <p className="truncate text-[12px] text-muted-text">
                            {userMeta}
                          </p>
                        )}
                      </div>
                    )}
                    <Link
                      href="/profile"
                      role="menuitem"
                      onClick={() => setAvatarMenuOpen(false)}
                      className="mt-1 flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[14px] text-ink hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                    >
                      <User className="h-4 w-4 text-muted-text" aria-hidden="true" />
                      Profile
                    </Link>
                    <Link
                      href="/help"
                      role="menuitem"
                      onClick={() => setAvatarMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[14px] text-ink hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                    >
                      <HelpCircle className="h-4 w-4 text-muted-text" aria-hidden="true" />
                      Help
                    </Link>
                    {onLogout && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAvatarMenuOpen(false);
                          onLogout();
                        }}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-[8px] border-t border-border-subtle px-3 py-2 text-[14px] text-error-text hover:bg-error-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Log out
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <>
                {userName && (
                  <div className="hidden min-w-0 max-w-[190px] text-right leading-tight lg:block">
                    <p className="truncate text-[13px] font-semibold text-white">
                      {userName}
                    </p>
                    {userMeta && (
                      <p className="truncate text-[11px] text-white/80">{userMeta}</p>
                    )}
                  </div>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="hidden h-9 items-center gap-1.5 rounded-[8px] border border-white/30 bg-white/10 px-3 text-[13px] font-medium text-white transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90 lg:inline-flex"
                  >
                    <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Log out</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Open navigation menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90 lg:hidden"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Admin Mobile / Tablet slide-over menu drawer */}
      {!showUserChrome && (
        <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/50 lg:hidden" />
            <DialogPrimitive.Content className="fixed inset-y-0 right-0 z-50 flex w-[280px] max-w-[85vw] flex-col bg-aegean text-white shadow-lifted focus:outline-none lg:hidden">
              <div className="flex h-16 items-center justify-between border-b border-white/15 px-5">
                <DialogPrimitive.Title className="text-[15px] font-semibold text-white">
                  {portalLabel}
                </DialogPrimitive.Title>
                <DialogPrimitive.Close
                  aria-label="Close navigation menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-white hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </DialogPrimitive.Close>
              </div>
              <nav
                aria-label={`${portalLabel} menu`}
                className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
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
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-[8px] px-3.5 py-2.5 text-[14px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90",
                        active
                          ? "bg-white text-aegean font-semibold"
                          : "text-white/90 hover:bg-white/15 hover:text-white"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {showBadge && (
                        <span
                          className={cn(
                            "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                            active ? "bg-aegean text-white" : "bg-white text-aegean"
                          )}
                        >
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
                      <p className="truncate text-[14px] font-semibold text-white">
                        {userName}
                      </p>
                      {userMeta && (
                        <p className="truncate text-[12px] text-white/80">{userMeta}</p>
                      )}
                    </div>
                  )}
                  {onLogout && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onLogout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-[14px] font-medium text-white/90 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/90"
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
      )}

      {/* Main Content — shares the exact same 1216px container & horizontal padding */}
      <main className={cn("min-w-0 flex-1", showUserChrome && "pb-20 lg:pb-0")}>
        <div className="mx-auto w-full max-w-[1216px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile bottom navigation bar (User portal only: 5 primary items, >=44px targets) */}
      {showUserChrome && (
        <nav
          aria-label="Mobile navigation"
          className="fixed right-0 bottom-0 left-0 z-30 border-t border-border-subtle bg-surface lg:hidden"
        >
          <div className="grid grid-cols-5">
            {items.slice(0, 5).map((item) => {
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
                    "relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aegean",
                    active ? "text-aegean font-semibold" : "text-muted-text"
                  )}
                >
                  <span className="relative inline-flex">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {showBadge && (
                      <span className="absolute -top-1.5 -right-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-scarlet px-1 text-[10px] font-bold leading-none text-white tabular-nums">
                        {unreadCount > 9 ? "9+" : unreadCount}
                      </span>
                    )}
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
