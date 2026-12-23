"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Coins, ShieldCheck, UserPlus, Wallet } from "lucide-react";
import { AUTH_COLORS, type AuthMode } from "@/components/auth/poses";
import { cn } from "@/lib/utils";

export interface FeatureCardData {
  title: string;
  description: string;
  icon: "task" | "proof" | "coins" | "signup" | "approval" | "wallet";
}

export const SIGN_IN_CARDS: FeatureCardData[] = [
  { title: "Pick a task", description: "Clear steps & deadlines", icon: "task" },
  { title: "Verified proof", description: "Reviewed by admin", icon: "proof" },
  { title: "Earn coins", description: "Live wallet balance", icon: "coins" },
];

export const SIGN_UP_CARDS: FeatureCardData[] = [
  { title: "Create account", description: "Takes a minute", icon: "signup" },
  { title: "Admin approval", description: "We verify every member", icon: "approval" },
  { title: "Start earning", description: "Coins in your wallet", icon: "wallet" },
];

function CardIcon({ name, active }: { name: FeatureCardData["icon"]; active: boolean }) {
  const cls = cn("h-5 w-5", active ? "text-[#142326]" : "text-[#1F6A6E]");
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
              "relative overflow-visible rounded-[16px] p-3.5 shadow-soft",
              compact && "min-w-[200px] shrink-0 snap-start"
            )}
          >
            {/* Smooth sliding lime highlight */}
            {isActive && (
              <motion.div
                layoutId={compact ? "auth-card-hl-mobile" : "auth-card-hl-desktop"}
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
                style={{ backgroundColor: AUTH_COLORS.amber }}
                className="pointer-events-none absolute inset-0 rounded-[16px]"
              />
            )}

            {/* Coin burst on successful sign in */}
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
                      style={{ backgroundColor: AUTH_COLORS.amber }}
                      className="pointer-events-none absolute top-2 right-6 z-20 inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#111718] text-[10px] font-black text-[#111718]"
                    >
                      ₹
                    </motion.span>
                  ))}
                </>
              )}
            </AnimatePresence>

            <div className="relative z-10">
              <CardIcon name={card.icon} active={isActive} />
              <p className="mt-2.5 text-[14px] font-bold leading-tight text-[#111718]">
                {card.title}
              </p>
              <p className="mt-1 text-[12px] leading-snug text-[#111718]/75">
                {card.description}
              </p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
