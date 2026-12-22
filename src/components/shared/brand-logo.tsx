import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ tone = "dark", compact = false, className }: BrandLogoProps) {
  const isLight = tone === "light";
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-9 w-9 shrink-0 items-end justify-center overflow-hidden rounded-t-full rounded-b-[8px]",
          isLight ? "bg-linen text-aegean" : "bg-aegean text-linen"
        )}
      >
        <span className="mb-1.5 h-3.5 w-3.5 rounded-full bg-scarlet" />
      </span>
      {!compact && (
        <span
          className={cn(
            "text-[22px] font-black tracking-[-0.03em] leading-none",
            isLight ? "text-linen" : "text-ink"
          )}
        >
          Vivid
        </span>
      )}
    </span>
  );
}
