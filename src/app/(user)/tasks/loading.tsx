import { Skeleton } from "@/components/ui/skeleton";

export default function UserTasksLoading() {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-32 rounded-[8px]" />
          <Skeleton className="h-4 w-72 max-w-full rounded-[6px]" />
        </div>
        <Skeleton className="h-10 w-52 rounded-[10px]" />
      </div>

      <Skeleton className="h-24 w-full rounded-[12px]" />

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-[340px] rounded-[12px]" />
        ))}
      </div>
    </div>
  );
}
