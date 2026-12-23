import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  return (
    <span className={cn("inline-flex items-center select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/images/vivid-logo-f4790e.png"
        alt="Vivid"
        className={cn(
          "w-auto object-contain",
          compact ? "h-8" : "h-10 sm:h-11"
        )}
      />
    </span>
  );
}
