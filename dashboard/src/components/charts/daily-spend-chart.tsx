"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  AXIS_TICK,
  ChartDataTable,
  ChartEmpty,
  GRID_STROKE,
  HOVER_BAND,
  TooltipCard,
  compactRupees,
  tooltipDate,
} from "@/components/charts/chart-kit";
import { formatDate, formatDay, formatRupees } from "@/lib/format";

export interface DailySpendPoint {
  date: string;
  spend: number;
}

function SpendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <TooltipCard
      title={tooltipDate(label)}
      rows={[{ label: "Spend", value: formatRupees(payload[0].value) }]}
    />
  );
}

/**
 * Total spend per day as one series of columns. The most recent `recentDays`
 * are drawn in the accent, the rest in neutral, so the "last 7 days against the
 * prior 7" comparison in the figures above is visible in the chart. A labelled
 * band marks the same days, so the split does not rest on colour; the key for
 * the two tones is rendered by the page, beside the panel title. The same
 * figures are available as a table under the plot.
 */
export function DailySpendChart({
  data,
  recentDays = 7,
  height = 264,
}: {
  data: DailySpendPoint[];
  recentDays?: number;
  height?: number;
}) {
  if (data.length === 0) return <ChartEmpty height={height} />;
  const firstRecent = data.length - recentDays;
  const bandLabel = recentDays === 1 ? "Latest day" : `Last ${recentDays} days`;

  return (
    <>
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        margin={{ top: 22, right: 4, bottom: 0, left: 0 }}
        barCategoryGap={2}
        title="Daily spend, all segments"
        desc="One bar per day. Use the left and right arrow keys to read each day."
      >
        <CartesianGrid vertical={false} stroke={GRID_STROKE} />
        {firstRecent > 0 ? (
          <ReferenceArea
            x1={data[firstRecent].date}
            x2={data[data.length - 1].date}
            fill="var(--sunken)"
            fillOpacity={0.7}
            stroke="none"
            ifOverflow="visible"
            label={{ value: bandLabel, position: "top", fontSize: 11, fill: "var(--muted)" }}
          />
        ) : null}
        <XAxis
          dataKey="date"
          tickFormatter={(v) => formatDay(v)}
          tick={AXIS_TICK}
          axisLine={{ stroke: "var(--chart-axis)" }}
          tickLine={false}
          minTickGap={32}
        />
        <YAxis
          tickFormatter={compactRupees}
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
          width={44}
          tickCount={4}
        />
        <Tooltip cursor={HOVER_BAND} content={<SpendTooltip />} isAnimationActive={false} />
        <Bar dataKey="spend" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
          {data.map((point, i) => (
            <Cell
              key={point.date}
              fill={i >= firstRecent ? "var(--accent)" : "var(--chart-bar)"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
    <ChartDataTable
      caption="Daily spend, all segments"
      columns={["Date", "Spend"]}
      rows={data.map((point) => [formatDate(point.date), formatRupees(point.spend)])}
    />
    </>
  );
}
