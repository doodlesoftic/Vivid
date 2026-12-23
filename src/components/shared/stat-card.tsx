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
        tone === "primary" && "border-aegean bg-aegean text-ink",
        tone === "accent" && "border-scarlet bg-lime-tint/60 text-ink",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "text-[14px] font-semibold",
            tone === "primary" ? "text-ink/85" : "text-muted-text"
          )}
        >
          {label}
        </span>
        {icon && (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
              tone === "primary" && "bg-surface/40 text-ink",
              tone === "accent" && "bg-scarlet text-ink",
              tone === "success" && "bg-aegean-tint text-aegean-dark",
              tone === "default" && "bg-aegean-tint text-aegean-dark"
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <p className="type-stat text-ink">{formatted}</p>
      {helperText && (
        <p
          className={cn(
            "text-[13px]",
            tone === "primary" ? "text-ink/75" : "text-muted-text"
          )}
        >
          {helperText}
        </p>
      )}
    </Card>
  );
}
