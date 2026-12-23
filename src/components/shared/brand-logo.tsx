import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ tone = "dark", compact = false, className }: BrandLogoProps) {
  const isOnColor = tone === "light";
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-9 w-9 shrink-0 items-end justify-center overflow-hidden rounded-t-full rounded-b-[8px]",
          isOnColor ? "bg-surface text-ink" : "bg-aegean text-ink"
        )}
      >
        <span className="mb-1.5 h-3.5 w-3.5 rounded-full bg-scarlet" />
      </span>
      {!compact && (
        <span className="text-[22px] font-black tracking-[-0.03em] leading-none text-ink">
          Vivid
        </span>
      )}
    </span>
  );
}
