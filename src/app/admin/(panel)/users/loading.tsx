import { Skeleton } from "@/components/ui/skeleton";

export default function AdminUsersLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-32 rounded-[8px]" />
          <Skeleton className="h-4 w-72 max-w-full rounded-[6px]" />
        </div>
        <Skeleton className="h-10 w-32 rounded-[10px]" />
      </div>

      <div className="rounded-[12px] border border-border-subtle bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Skeleton className="h-9 w-20 rounded-[8px]" />
            <Skeleton className="h-9 w-24 rounded-[8px]" />
            <Skeleton className="h-9 w-24 rounded-[8px]" />
            <Skeleton className="h-9 w-24 rounded-[8px]" />
          </div>
          <Skeleton className="h-10 w-64 max-w-full rounded-[10px]" />
        </div>
        <div className="space-y-2.5 pt-2">
          <Skeleton className="h-12 w-full rounded-[8px]" />
          <Skeleton className="h-14 w-full rounded-[8px]" />
          <Skeleton className="h-14 w-full rounded-[8px]" />
          <Skeleton className="h-14 w-full rounded-[8px]" />
        </div>
      </div>
    </div>
  );
}
