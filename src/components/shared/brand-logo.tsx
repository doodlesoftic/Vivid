import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ tone = "dark", compact = false, className }: BrandLogoProps) {
  const wordmarkSrc =
    tone === "light"
      ? "/images/vivid-logo-light.png"
      : "/images/vivid-logo-dark.png";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/vivid-icon.png"
        alt=""
        aria-hidden="true"
        className={cn(
          "shrink-0 rounded-[22%] object-contain",
          compact ? "h-8 w-8" : "h-11 w-11 sm:h-12 sm:w-12"
        )}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={wordmarkSrc}
        alt="Vivid"
        className={cn(
          "w-auto object-contain",
          compact ? "h-8" : "h-11 sm:h-12"
        )}
      />
    </span>
  );
}
