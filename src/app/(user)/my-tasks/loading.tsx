import { Card } from "@/components/ui/card";

export default function MyTasksLoading() {
  return (
    <div className="mx-auto max-w-[1216px] space-y-5" aria-busy="true" aria-label="Loading my tasks">
      {/* Header + summary figures skeleton */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-36 animate-pulse rounded-[8px] bg-border-subtle/70" />
          <div className="h-4 w-72 animate-pulse rounded-[6px] bg-border-subtle/50" />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-[62px] w-[104px] animate-pulse rounded-[12px] border border-border-subtle bg-surface sm:w-[124px]"
            />
          ))}
        </div>
      </div>

      {/* Tabs skeleton */}
      <div className="flex gap-2 rounded-[12px] border border-border-subtle bg-surface p-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-9 w-28 animate-pulse rounded-[10px] bg-border-subtle/60" />
        ))}
      </div>

      {/* Toolbar skeleton */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="h-10 w-full animate-pulse rounded-[10px] bg-surface lg:max-w-[340px]" />
        <div className="flex gap-2">
          <div className="h-10 w-32 animate-pulse rounded-[10px] bg-surface" />
          <div className="h-10 w-28 animate-pulse rounded-[10px] bg-surface" />
          <div className="h-10 w-32 animate-pulse rounded-[10px] bg-surface" />
        </div>
      </div>

      {/* Rows container skeleton */}
      <Card className="overflow-hidden p-0">
        <div className="h-8 border-b border-border-subtle bg-background/70" />
        <div className="divide-y divide-border-subtle">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex min-h-[80px] items-center justify-between gap-4 px-4 py-3.5">
              <div className="flex flex-1 items-center gap-3">
                <div className="h-12 w-16 shrink-0 animate-pulse rounded-[8px] bg-border-subtle/60" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-border-subtle/70" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-border-subtle/50" />
                </div>
              </div>
              <div className="hidden items-center gap-3 sm:flex">
                <div className="h-6 w-24 animate-pulse rounded-full bg-border-subtle/60" />
                <div className="h-5 w-16 animate-pulse rounded bg-border-subtle/60" />
                <div className="h-9 w-28 animate-pulse rounded-[8px] bg-border-subtle/70" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
