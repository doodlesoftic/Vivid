import { ListSkeleton } from "@/components/shared/list-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function UserPortalLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-2 pb-2">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <ListSkeleton variant="cards" count={3} />
    </div>
  );
}
