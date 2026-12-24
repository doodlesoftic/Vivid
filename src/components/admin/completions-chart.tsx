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

export type ChartMetric = "completions" | "signups" | "coins_issued" | "coins_paid";

export interface DailyMetricPoint {
  dateKey: string;
  label: string;
  fullDate: string;
  completions: number;
  signups: number;
  coins_issued: number;
  coins_paid: number;
}

const METRIC_META: Record<
  ChartMetric,
  { label: string; color: string; unitSingular: string; unitPlural: string; isCoins: boolean }
> = {
  completions: {
    label: "Completions",
    color: "#2F7378",
    unitSingular: "completion",
    unitPlural: "completions",
    isCoins: false,
  },
  signups: {
    label: "Signups",
    color: "#2563EB",
    unitSingular: "signup",
    unitPlural: "signups",
    isCoins: false,
  },
  coins_issued: {
    label: "Coins issued",
    color: "#B85208",
    unitSingular: "coin",
    unitPlural: "coins",
    isCoins: true,
  },
  coins_paid: {
    label: "Coins paid",
    color: "#1E7A4C",
    unitSingular: "coin",
    unitPlural: "coins",
    isCoins: true,
  },
};

function CustomTooltip({
  active,
  payload,
  metric,
}: {
  active?: boolean;
  payload?: Array<{ payload: DailyMetricPoint }>;
  metric: ChartMetric;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  const meta = METRIC_META[metric];
  const val = point[metric];
  const word = val === 1 ? meta.unitSingular : meta.unitPlural;

  return (
    <div className="rounded-[10px] border border-border-subtle bg-surface px-3.5 py-2.5 text-[13px] text-ink shadow-soft">
      <p className="font-semibold text-ink">{point.fullDate}</p>
      <p className="mt-1 text-muted-text">
        <span className="font-semibold tabular-nums" style={{ color: meta.color }}>
          {meta.isCoins ? formatCoins(val) : val}
        </span>{" "}
        {word}
      </p>
      {metric === "completions" && point.coins_issued > 0 && (
        <p className="text-[12px] text-muted-text">
          {formatCoins(point.coins_issued)} coins issued that day
        </p>
      )}
    </div>
  );
}

export function CompletionsChart({
  data,
  metric,
  rangeDays,
}: {
  data: DailyMetricPoint[];
  metric: ChartMetric;
  rangeDays: number;
}) {
  const meta = METRIC_META[metric];
  const total = data.reduce((sum, d) => sum + d[metric], 0);
  const activeDays = data.filter((d) => d[metric] > 0).length;

  if (total === 0) {
    return (
      <div className="flex h-[240px] flex-col items-center justify-center rounded-[10px] border border-dashed border-border-subtle bg-background px-4 text-center">
        <span
          aria-hidden="true"
          className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-[10px] bg-aegean-tint text-aegean"
        >
          <BarChart3 className="h-5 w-5" />
        </span>
        <p className="text-[14px] font-semibold text-ink">
          No {meta.label.toLowerCase()} in this period
        </p>
        <p className="mt-1 max-w-xs text-[12px] text-muted-text">
          Try a wider date range or publish a new task to encourage activity.
        </p>
        {metric === "completions" && (
          <Button asChild variant="cta" size="sm" className="mt-3">
            <Link href="/admin/tasks/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add task
            </Link>
          </Button>
        )}
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d[metric]), 1);
  const yDomainMax = Math.max(2, Math.ceil(maxVal * 1.15));
  const xInterval = rangeDays <= 10 ? 0 : rangeDays <= 35 ? 4 : Math.max(1, Math.floor(data.length / 7));

  return (
    <div className="space-y-2">
      <div className="h-[232px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#DCE5E5" vertical={false} />
            <XAxis
              dataKey="label"
              interval={xInterval}
              tick={{ fontSize: 11, fill: "#52656A" }}
              axisLine={{ stroke: "#DCE5E5" }}
              tickLine={false}
              minTickGap={14}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, yDomainMax]}
              tick={{ fontSize: 11, fill: "#52656A" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<CustomTooltip metric={metric} />}
              cursor={{ fill: "rgba(47, 115, 120, 0.08)" }}
            />
            <Bar
              dataKey={metric}
              name={meta.label}
              fill={meta.color}
              radius={[5, 5, 0, 0]}
              maxBarSize={32}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {activeDays <= 2 && (
        <p className="text-[12px] text-muted-text">
          Limited data in this period ({activeDays} {activeDays === 1 ? "day" : "days"} with{" "}
          {meta.label.toLowerCase()}).
        </p>
      )}

      {/* Accessible text alternative for screen readers */}
      <table className="sr-only">
        <caption>
          Daily {meta.label.toLowerCase()} ({rangeDays} days)
        </caption>
        <thead>
          <tr>
            <th>Date</th>
            <th>{meta.label}</th>
          </tr>
        </thead>
        <tbody>
          {data
            .filter((d) => d[metric] > 0)
            .map((d) => (
              <tr key={d.dateKey}>
                <td>{d.fullDate}</td>
                <td>{d[metric]}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
