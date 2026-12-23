import Link from "next/link";
import { cn, formatCoins } from "@/lib/utils";
import { Card } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  helperText?: string;
  tone?: "default" | "primary" | "accent" | "success";
  icon?: React.ReactNode;
  href?: string;
  className?: string;
}

export function StatCard({
  label,
  value,
  helperText,
  tone = "default",
  icon,
  href,
  className,
}: StatCardProps) {
  const formatted = typeof value === "number" ? formatCoins(value) : value;

  const content = (
    <Card
      className={cn(
        "vivid-card-interactive flex h-full flex-col gap-3 p-6",
        href && "cursor-pointer",
        tone === "primary" && "border-aegean bg-aegean text-white",
        tone === "accent" && "border-scarlet bg-lime-tint/70 text-ink",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-[14px] font-semibold",
            tone === "primary" ? "text-white/90" : "text-muted-text"
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
              tone === "primary" && "bg-white/20 text-white",
              tone === "accent" && "bg-scarlet text-white",
              tone === "success" && "bg-aegean-tint text-aegean-dark",
              tone === "default" && "bg-aegean-tint text-aegean-dark"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className={cn("type-stat", tone === "primary" ? "text-white" : "text-ink")}>
        {formatted}
      </p>
      {helperText && (
        <p
          className={cn(
            "text-[13px]",
            tone === "primary" ? "text-white/85" : "text-muted-text"
          )}
        >
          {helperText}
        </p>
      )}
    </Card>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aegean"
      >
        {content}
      </Link>
    );
  }

  return content;
}
