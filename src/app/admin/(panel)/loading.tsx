import { ListSkeleton } from "@/components/shared/list-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminPanelLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 pb-2">
        <Skeleton className="h-9 w-52" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28 rounded-[16px]" />
        <Skeleton className="h-28 rounded-[16px]" />
        <Skeleton className="h-28 rounded-[16px]" />
        <Skeleton className="h-28 rounded-[16px]" />
      </div>
      <ListSkeleton variant="rows" count={4} />
    </div>
  );
}
