import { Card } from "@/components/ui/card";

export default function NotificationsLoading() {
  return (
    <div
      className="mx-auto max-w-[840px] space-y-5"
      aria-busy="true"
      aria-label="Loading notifications"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-44 animate-pulse rounded-[8px] bg-border-subtle/70" />
          <div className="h-4 w-72 animate-pulse rounded-[6px] bg-border-subtle/50" />
        </div>
        <div className="h-10 w-36 animate-pulse rounded-[10px] bg-surface" />
      </div>

      <div className="flex gap-2 rounded-[12px] border border-border-subtle bg-surface p-1.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-9 w-24 animate-pulse rounded-[9px] bg-border-subtle/60" />
        ))}
      </div>

      <div className="space-y-2">
        <div className="h-4 w-16 animate-pulse rounded bg-border-subtle/60" />
        <Card className="divide-y divide-border-subtle overflow-hidden p-0">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex min-h-[72px] items-start gap-3.5 px-4 py-3.5 sm:px-5">
              <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-border-subtle/60" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-44 animate-pulse rounded bg-border-subtle/70" />
                <div className="h-3.5 w-3/4 animate-pulse rounded bg-border-subtle/50" />
              </div>
              <div className="h-4 w-14 animate-pulse rounded bg-border-subtle/60" />
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
