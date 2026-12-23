import { Inbox } from "lucide-react";
import { ArchFrame } from "@/components/shared/arch-frame";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[16px] border border-border-subtle bg-surface px-6 py-12 text-center shadow-soft",
        className
      )}
    >
      <ArchFrame
        variant="linen"
        className="mb-5 flex h-24 w-20 items-center justify-center p-0 pt-3 text-aegean-dark"
      >
        {icon ?? <Inbox className="h-8 w-8" aria-hidden="true" />}
      </ArchFrame>
      <h3 className="type-section-title">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] text-muted-text">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
