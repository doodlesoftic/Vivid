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
        "flex h-full flex-col gap-2 p-5 transition-colors duration-150",
        href && "cursor-pointer hover:border-aegean hover:bg-surface",
        tone === "primary" && "border-aegean bg-aegean text-white",
        tone === "accent" && "border-attention-text/30 bg-attention-bg text-ink",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-[13px] font-medium",
            tone === "primary" ? "text-white/90" : "text-muted-text"
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]",
              tone === "primary" && "bg-white/15 text-white",
              tone === "accent" && "bg-attention-text/15 text-attention-text",
              tone === "success" && "bg-success-tint text-success",
              tone === "default" && "bg-aegean-tint text-aegean"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p
        className={cn(
          "text-[32px] font-bold leading-none tracking-[-0.025em] tabular-nums",
          tone === "primary" ? "text-white" : "text-ink"
        )}
      >
        {formatted}
      </p>
      {helperText && (
        <p
          className={cn(
            "mt-0.5 text-[13px] leading-snug",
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
        className="block rounded-[12px] focus:outline-none focus-visible:ring-2 focus-visible:ring-aegean focus-visible:ring-offset-2"
      >
        {content}
      </Link>
    );
  }

  return content;
}
