import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-4 rounded-[16px] border-2 border-scarlet/35 bg-error-tint p-6 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-scarlet text-linen"
        >
          <AlertCircle className="h-5 w-5" />
        </span>
        <div className="space-y-1">
          <p className="text-[14px] font-bold uppercase tracking-wide text-scarlet">Error</p>
          <h3 className="text-[18px] font-bold text-ink">{title}</h3>
          <p className="text-[14px] text-ink/80">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button type="button" variant="destructive" onClick={onRetry} className="shrink-0">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
