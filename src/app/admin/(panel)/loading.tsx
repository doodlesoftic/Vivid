import { Skeleton } from "@/components/ui/skeleton";

export default function AdminPanelLoading() {
  return (
    <div className="space-y-6">
      {/* Title row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52 rounded-[8px]" />
          <Skeleton className="h-4 w-80 max-w-full rounded-[6px]" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-56 rounded-[10px]" />
          <Skeleton className="h-10 w-28 rounded-[10px]" />
        </div>
      </div>

      {/* Needs your attention */}
      <Skeleton className="h-24 w-full rounded-[12px]" />

      {/* Four stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-[116px] rounded-[12px]" />
        <Skeleton className="h-[116px] rounded-[12px]" />
        <Skeleton className="h-[116px] rounded-[12px]" />
        <Skeleton className="h-[116px] rounded-[12px]" />
      </div>

      {/* 2/3 Chart + 1/3 Recent activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[340px] rounded-[12px] lg:col-span-2" />
        <Skeleton className="h-[340px] rounded-[12px]" />
      </div>

      {/* Task performance + Top 5 users */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[280px] rounded-[12px]" />
        <Skeleton className="h-[280px] rounded-[12px]" />
      </div>
    </div>
  );
}
