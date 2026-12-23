"use client";

import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Coins, ShieldCheck, UserPlus, Wallet } from "lucide-react";
import { AUTH_COLORS, type AuthMode } from "@/components/auth/poses";
import { cn } from "@/lib/utils";

export interface FeatureCardData {
  title: string;
  description: string;
  icon: "task" | "proof" | "coins" | "signup" | "approval" | "wallet";
  href: string;
}

export const SIGN_IN_CARDS: FeatureCardData[] = [
  { title: "Tasks", description: "Pick & finish", icon: "task", href: "/tasks" },
  { title: "Verified", description: "Admin checked", icon: "proof", href: "/completed" },
  { title: "Wallet", description: "Live coin balance", icon: "coins", href: "/wallet" },
];

export const SIGN_UP_CARDS: FeatureCardData[] = [
  { title: "Sign up", description: "Takes a minute", icon: "signup", href: "/register" },
  { title: "Approval", description: "Fast review", icon: "approval", href: "/pending" },
  { title: "Earn coins", description: "In your wallet", icon: "wallet", href: "/wallet" },
];

function CardIcon({ name, active }: { name: FeatureCardData["icon"]; active: boolean }) {
  const cls = cn("h-5 w-5 transition-colors", active ? "text-white" : "text-[#1F6A6E]");
  switch (name) {
    case "task":
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case "proof":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "coins":
      return <Coins className={cls} aria-hidden="true" />;
    case "signup":
      return <UserPlus className={cls} aria-hidden="true" />;
    case "approval":
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case "wallet":
      return <Wallet className={cls} aria-hidden="true" />;
  }
}

export function FeatureCards({
  mode,
  activeIndex = 0,
  onHoverChange,
  compact = false,
  burstCoins = false,
}: {
  mode: AuthMode;
  activeIndex?: number;
  onHoverChange?: (index: number | null) => void;
  compact?: boolean;
  burstCoins?: boolean;
}) {
  const cards = mode === "signin" ? SIGN_IN_CARDS : SIGN_UP_CARDS;

  return (
    <div
      className={cn(
        compact
          ? "flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory"
          : "grid grid-cols-3 gap-3"
      )}
    >
      {cards.map((card, index) => {
        const isActive = index === activeIndex;
        const isCoinCard = card.icon === "coins";
        return (
          <motion.div
            key={`${mode}-${card.title}`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.48,
              delay: index * 0.09,
              ease: [0.22, 1, 0.36, 1],
            }}
            whileHover={{ y: -5, transition: { duration: 0.18 } }}
            onMouseEnter={() => onHoverChange?.(index)}
            onMouseLeave={() => onHoverChange?.(null)}
            style={{ backgroundColor: AUTH_COLORS.paleTeal }}
            className={cn(
              "relative cursor-pointer overflow-visible rounded-[16px] shadow-soft transition-shadow hover:shadow-lifted",
              compact && "min-w-[180px] shrink-0 snap-start"
            )}
          >
            {isActive && (
              <motion.div
                layoutId={compact ? "auth-card-hl-mobile" : "auth-card-hl-desktop"}
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
                style={{ backgroundColor: AUTH_COLORS.amber }}
                className="pointer-events-none absolute inset-0 rounded-[16px]"
              />
            )}

            <AnimatePresence>
              {burstCoins && isCoinCard && (
                <>
                  {[-18, -6, 8, 20].map((dx, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 1, x: 0, y: 0, scale: 0.7 }}
                      animate={{ opacity: 0, x: dx, y: -58 - i * 8, scale: 1.15 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.75, delay: i * 0.06, ease: "easeOut" }}
                      style={{ backgroundColor: AUTH_COLORS.peach }}
                      className="pointer-events-none absolute top-2 right-6 z-20 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#142326] text-[10px] font-black text-[#142326]"
                    >
                      ₹
                    </motion.span>
                  ))}
                </>
              )}
            </AnimatePresence>

            <Link
              href={card.href}
              className="relative z-10 block h-full w-full cursor-pointer p-3.5"
            >
              <CardIcon name={card.icon} active={isActive} />
              <p
                className={cn(
                  "mt-2.5 text-[14px] font-bold leading-tight transition-colors",
                  isActive ? "text-white" : "text-[#142326]"
                )}
              >
                {card.title}
              </p>
              <p
                className={cn(
                  "mt-1 text-[12px] leading-snug transition-colors",
                  isActive ? "text-white/90" : "text-[#142326]/75"
                )}
              >
                {card.description}
              </p>
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
