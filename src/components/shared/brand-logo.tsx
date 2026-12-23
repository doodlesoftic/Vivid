import { cn } from "@/lib/utils";

interface BrandLogoProps {
  tone?: "light" | "dark";
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ tone = "dark", compact = false, className }: BrandLogoProps) {
  const src =
    tone === "light"
      ? "/images/vivid-logo-light.png"
      : "/images/vivid-logo-dark.png";

  return (
    <span className={cn("inline-flex items-center select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="Vivid"
        className={cn(
          "w-auto object-contain",
          compact ? "h-11" : "h-16 sm:h-20"
        )}
      />
    </span>
  );
}
