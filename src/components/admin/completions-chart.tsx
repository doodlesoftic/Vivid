"use client";

import Link from "next/link";
import { BarChart3, Plus } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { formatCoins } from "@/lib/utils";

export interface DailyCompletionPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  count: number;
  coins: number;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: DailyCompletionPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const completionWord = point.count === 1 ? "completion" : "completions";
  const coinWord = point.coins === 1 ? "coin" : "coins";

  return (
    <div className="rounded-[10px] border border-border-subtle bg-surface px-3.5 py-2.5 text-[13px] text-ink shadow-soft">
      <p className="font-semibold text-ink">{point.fullDate}</p>
      <p className="mt-1 text-muted-text">
        <span className="font-semibold text-ink tabular-nums">{point.count}</span>{" "}
        {completionWord}
      </p>
      <p className="text-muted-text">
        <span className="font-semibold text-aegean tabular-nums">
          {formatCoins(point.coins)}
        </span>{" "}
        {coinWord}
      </p>
    </div>
  );
}

export function CompletionsChart({
  data,
  rangeDays,
}: {
  data: DailyCompletionPoint[];
  rangeDays: 7 | 30 | 90;
}) {
  const totalCompletions = data.reduce((sum, d) => sum + d.count, 0);

  if (totalCompletions === 0) {
    return (
      <div className="flex h-[260px] flex-col items-center justify-center rounded-[10px] border border-dashed border-border-subtle bg-background px-4 text-center">
        <span
          aria-hidden="true"
          className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-aegean-tint text-aegean"
        >
          <BarChart3 className="h-5 w-5" />
        </span>
        <p className="text-[15px] font-semibold text-ink">No completions in this period</p>
        <p className="mt-1 max-w-xs text-[13px] text-muted-text">
          Publish a task so users can start submitting proofs and earning coins.
        </p>
        <Button asChild variant="cta" size="sm" className="mt-4">
          <Link href="/admin/tasks/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add task
          </Link>
        </Button>
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);
  const yDomainMax = Math.max(2, Math.ceil(maxCount * 1.15));
  const xInterval = rangeDays === 7 ? 0 : rangeDays === 30 ? 4 : 13;

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E5" vertical={false} />
          <XAxis
            dataKey="label"
            interval={xInterval}
            tick={{ fontSize: 12, fill: "#52656A" }}
            axisLine={{ stroke: "#DCE5E5" }}
            tickLine={false}
            minTickGap={14}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, yDomainMax]}
            tick={{ fontSize: 12, fill: "#52656A" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<CustomTooltip />}
            cursor={{ fill: "rgba(47, 115, 120, 0.08)" }}
          />
          <Bar
            dataKey="count"
            name="Completions"
            fill="#2F7378"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
