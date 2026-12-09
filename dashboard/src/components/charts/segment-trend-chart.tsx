"use client";

import * as React from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import {
  AXIS_TICK,
  ChartDataTable,
  ChartEmpty,
  GRID_STROKE,
  TooltipCard,
  compactRupees,
  tooltipDate,
} from "@/components/charts/chart-kit";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCount, formatDate, formatDay, formatRupees } from "@/lib/format";
import { compareSegments, segmentColor } from "@/lib/overview";

export interface SegmentTrendPoint {
  date: string;
  [segment: string]: string | number | null;
}

function TrendTooltip({
  active,
  payload,
  label,
  money,
}: {
  active?: boolean;
  payload?: Array<{ dataKey: string; value: number | null }>;
  label?: string;
  money: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <TooltipCard
      title={tooltipDate(label)}
      rows={[...payload]
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        .map((p) => ({
          label: String(p.dataKey),
          value: p.value === null ? "—" : money ? formatRupees(p.value) : formatCount(p.value),
          color: segmentColor(String(p.dataKey)),
        }))}
    />
  );
}

/**
 * One line per segment over time. A segment always wears the same colour
 * (lib/overview segmentColor), in every chart and in both themes; the key above
 * the plot names each line, the tooltip names every value, and the same figures
 * are available as a table under the plot.
 */
export function SegmentTrendChart({
  title,
  description,
  data,
  segments,
  valuePrefix = "",
  height = 280,
  headingLevel = 3,
}: {
  title: string;
  description?: string;
  data: SegmentTrendPoint[];
  segments: string[];
  valuePrefix?: string;
  height?: number;
  /** 2 when the chart sits directly under the page title, 3 inside a titled section. */
  headingLevel?: 2 | 3;
}) {
  const money = valuePrefix === "₹";
  const ordered = [...segments].sort(compareSegments);
  const print = (value: string | number | null | undefined): string =>
    typeof value !== "number" ? "—" : money ? formatRupees(value) : formatCount(value);

  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle as={headingLevel === 2 ? "h2" : "h3"}>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <ChartEmpty />
        ) : (
          <>
            <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary">
              {ordered.map((seg) => (
                <li key={seg} className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: segmentColor(seg) }}
                  />
                  {seg}
                </li>
              ))}
            </ul>
            <ResponsiveContainer width="100%" height={height}>
              <LineChart
                data={data}
                margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
                title={title}
                desc={`One line per segment: ${ordered.join(", ")}. Use the left and right arrow keys to read each day.`}
              >
                <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => formatDay(v)}
                  tick={AXIS_TICK}
                  axisLine={{ stroke: "var(--chart-axis)" }}
                  tickLine={false}
                  minTickGap={32}
                />
                <YAxis
                  tickFormatter={money ? compactRupees : undefined}
                  tick={AXIS_TICK}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  tickCount={4}
                />
                <Tooltip
                  cursor={{ stroke: "var(--chart-axis)" }}
                  content={<TrendTooltip money={money} />}
                  isAnimationActive={false}
                />
                {ordered.map((seg) => (
                  <Line
                    key={seg}
                    type="linear"
                    dataKey={seg}
                    stroke={segmentColor(seg)}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, stroke: "var(--surface)", strokeWidth: 2 }}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
            <ChartDataTable
              caption={description ? `${title}. ${description}` : title}
              columns={["Date", ...ordered]}
              rows={data.map((point) => [formatDate(point.date), ...ordered.map((seg) => print(point[seg]))])}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
