import { cn, formatCoins } from "@/lib/utils";
import { Card } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  helperText?: string;
  tone?: "default" | "primary" | "accent" | "success";
  icon?: React.ReactNode;
  className?: string;
}

export function StatCard({
  label,
  value,
  helperText,
  tone = "default",
  icon,
  className,
}: StatCardProps) {
  const formatted = typeof value === "number" ? formatCoins(value) : value;

  return (
    <Card
      className={cn(
        "vivid-card-interactive flex flex-col gap-3 p-6",
        tone === "primary" && "border-aegean bg-aegean text-linen",
        tone === "accent" && "border-scarlet/30",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-[14px] font-medium",
            tone === "primary" ? "text-linen/90" : "text-muted-text"
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
              tone === "primary" && "bg-surface/15 text-linen",
              tone === "accent" && "bg-error-tint text-scarlet",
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
          "type-stat",
          tone === "primary" && "text-linen",
          tone === "accent" && "text-scarlet",
          tone === "success" && "text-success",
          tone === "default" && "text-ink"
        )}
      >
        {formatted}
      </p>
      {helperText && (
        <p
          className={cn(
            "text-[13px]",
            tone === "primary" ? "text-linen/80" : "text-muted-text"
          )}
        >
          {helperText}
        </p>
      )}
    </Card>
  );
}
