import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ tone = "dark", compact = false, className }: BrandLogoProps) {
  const src =
    tone === "light"
      ? "/images/vivid-brand-white.png"
      : "/images/vivid-brand-color.png";

  return (
    <span className={cn("inline-flex items-center select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Vivid"
        className={cn(
          "w-auto object-contain",
          compact ? "h-9" : "h-12 sm:h-14"
        )}
      />
    </span>
  );
}
