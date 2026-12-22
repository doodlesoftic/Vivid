"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Coins } from "lucide-react";
import { cn, formatCoins } from "@/lib/utils";

interface CoinCounterProps {
  value: number;
  label?: string;
  size?: "md" | "lg";
  showIcon?: boolean;
  className?: string;
}

export function CoinCounter({
  value,
  label,
  size = "lg",
  showIcon = true,
  className,
}: CoinCounterProps) {
  const prefersReduced = useReducedMotion();
  const [animatedValue, setAnimatedValue] = useState(value);
  const previousRef = useRef(value);

  useEffect(() => {
    if (prefersReduced) {
      previousRef.current = value;
      return;
    }

    const startValue = previousRef.current;
    const diff = value - startValue;
    if (diff === 0) return;

    const duration = 240;
    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(startValue + diff * eased);
      previousRef.current = nextValue;
      setAnimatedValue(nextValue);

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, prefersReduced]);

  const displayValue = prefersReduced ? value : animatedValue;

  return (
    <span className={cn("inline-flex items-center gap-2 tabular-nums", className)}>
      {showIcon && (
        <span
          aria-hidden="true"
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-full bg-scarlet text-linen",
            size === "lg" ? "h-10 w-10" : "h-7 w-7"
          )}
        >
          <Coins className={size === "lg" ? "h-5 w-5" : "h-4 w-4"} />
        </span>
      )}
      <span className={cn(size === "lg" ? "type-stat" : "text-[22px] font-black leading-none")}>
        {formatCoins(displayValue)}
      </span>
      {label && <span className="text-[14px] font-medium text-muted-text">{label}</span>}
    </span>
  );
}
