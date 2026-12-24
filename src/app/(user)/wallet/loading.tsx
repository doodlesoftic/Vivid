import { Card } from "@/components/ui/card";

export default function WalletLoading() {
  return (
    <div className="mx-auto max-w-[1216px] space-y-6" aria-busy="true" aria-label="Loading wallet">
      <div className="space-y-2">
        <div className="h-8 w-28 animate-pulse rounded-[8px] bg-border-subtle/70" />
        <div className="h-4 w-80 animate-pulse rounded-[6px] bg-border-subtle/50" />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <div className="h-[196px] animate-pulse rounded-[12px] border border-border-subtle bg-surface lg:col-span-5" />
        <div className="grid grid-cols-2 gap-3 lg:col-span-7 lg:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[92px] animate-pulse rounded-[12px] border border-border-subtle bg-surface"
            />
          ))}
        </div>
      </div>

      <div className="h-[72px] animate-pulse rounded-[12px] border border-border-subtle bg-surface" />

      <div className="space-y-4">
        <div className="flex flex-wrap justify-between gap-3">
          <div className="h-11 w-64 animate-pulse rounded-[10px] bg-surface" />
          <div className="flex gap-2">
            <div className="h-10 w-28 animate-pulse rounded-[10px] bg-surface" />
            <div className="h-10 w-28 animate-pulse rounded-[10px] bg-surface" />
          </div>
        </div>
        <Card className="divide-y divide-border-subtle overflow-hidden p-0">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[68px] animate-pulse bg-surface px-5" />
          ))}
        </Card>
      </div>
    </div>
  );
}
