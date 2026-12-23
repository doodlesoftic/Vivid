import { Skeleton } from "@/components/ui/skeleton";

export default function UserHomeLoading() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-7">
          <Skeleton className="h-8 w-60 rounded-[8px]" />
          <Skeleton className="h-4 w-80 max-w-full rounded-[6px]" />
        </div>
        <Skeleton className="h-28 rounded-[12px] lg:col-span-5" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-[12px]" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-[12px] lg:col-span-2" />
        <Skeleton className="h-64 rounded-[12px]" />
      </div>
    </div>
  );
}
