import { Skeleton } from "@/components/ui/skeleton";

export default function UserHomeLoading() {
  return (
    <div className="space-y-8">
      {/* Welcome & Wallet */}
      <div className="grid items-center gap-6 lg:grid-cols-12">
        <div className="order-2 space-y-3 lg:order-1 lg:col-span-7">
          <Skeleton className="h-9 w-64 rounded-[8px]" />
          <Skeleton className="h-4 w-80 max-w-full rounded-[6px]" />
          <Skeleton className="h-11 w-36 rounded-[10px]" />
        </div>
        <Skeleton className="order-1 h-[132px] rounded-[16px] lg:order-2 lg:col-span-5" />
      </div>

      {/* Connected status strip */}
      <div className="flex flex-col gap-3 lg:flex-row">
        <Skeleton className="h-[80px] flex-1 rounded-[16px]" />
        <Skeleton className="h-[80px] rounded-[16px] lg:w-[230px]" />
      </div>

      {/* 2/3 Tasks + 1/3 Activity */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-6 w-48 rounded-[6px]" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-[310px] rounded-[12px]" />
            <Skeleton className="h-[310px] rounded-[12px]" />
            <Skeleton className="h-[310px] rounded-[12px]" />
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-6 w-36 rounded-[6px]" />
          <Skeleton className="h-[310px] rounded-[12px]" />
        </div>
      </div>
    </div>
  );
}
