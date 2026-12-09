import * as React from "react";

import { formatDate } from "@/lib/format";

/** Rupee axis labels: "₹1L", "₹50K". Axis ticks only; exact values are in the tooltip. */
export function compactRupees(value: number): string {
  if (!Number.isFinite(value)) return "";
  if (value >= 1_00_00_000) return `₹${+(value / 1_00_00_000).toFixed(1)}Cr`;
  if (value >= 1_00_000) return `₹${+(value / 1_00_000).toFixed(1)}L`;
  if (value >= 1_000) return `₹${+(value / 1_000).toFixed(0)}K`;
  return `₹${value}`;
}

export const AXIS_TICK = { fontSize: 11, fill: "var(--muted)" } as const;
export const GRID_STROKE = "var(--chart-grid)";
export const HOVER_BAND = { fill: "var(--sunken)", opacity: 0.6 } as const;

/** One tooltip look for every chart: the date or category, then one row per value. */
export function TooltipCard({
  title,
  rows,
}: {
  title: React.ReactNode;
  rows: Array<{ label: string; value: string; color?: string }>;
}) {
  return (
    // A live region: stepping through a chart with the arrow keys reads each point out.
    <div
      role="status"
      aria-live="assertive"
      className="rounded-lg border border-border bg-surface px-3 py-2 text-xs leading-5 shadow-[0_4px_12px_rgba(22,24,29,0.08)]"
    >
      <p className="font-medium text-foreground">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 text-muted">
          {row.color ? (
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-sm"
              style={{ backgroundColor: row.color }}
            />
          ) : null}
          <span>{row.label}</span>
          <span className="ml-auto pl-3 font-medium text-foreground">{row.value}</span>
        </p>
      ))}
    </div>
  );
}

export function tooltipDate(label: unknown): string {
  return typeof label === "string" ? formatDate(label) : "";
}

/**
 * The figures behind a chart as a real table, folded away under the plot. A
 * chart's exact values otherwise live only in its hover tooltip, which a screen
 * reader, a keyboard or a touch screen cannot rely on.
 */
export function ChartDataTable({
  caption,
  columns,
  rows,
}: {
  /** What the table holds, e.g. "Daily spend, all segments". */
  caption: string;
  /** Column headings; the first one names the row (usually "Date"). */
  columns: string[];
  /** One array per row, the row's name first, already formatted for display. */
  rows: string[][];
}) {
  return (
    <details className="mt-3 text-[13px]">
      <summary className="w-fit cursor-pointer text-muted transition-colors duration-150 hover:text-foreground">
        Show these figures as a table
      </summary>
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="scroll-thin relative mt-2 max-h-72 overflow-auto rounded-lg border border-line-soft focus-visible:-outline-offset-2"
      >
        <table className="w-full border-collapse text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((column, i) => (
                <th
                  key={column}
                  scope="col"
                  className={`sticky top-0 whitespace-nowrap border-b border-border bg-surface px-3 py-2 font-medium text-muted ${
                    i === 0 ? "text-left" : "text-right"
                  }`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[0]}>
                <th
                  scope="row"
                  className="whitespace-nowrap border-b border-line-soft px-3 py-1.5 text-left font-normal text-secondary"
                >
                  {row[0]}
                </th>
                {row.slice(1).map((cell, i) => (
                  <td
                    key={columns[i + 1]}
                    className="whitespace-nowrap border-b border-line-soft px-3 py-1.5 text-right text-foreground"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Shown in place of a chart when there is nothing to draw. */
export function ChartEmpty({ height = 160 }: { height?: number }) {
  return (
    <div
      className="flex items-center justify-center text-[13px] text-muted"
      style={{ height }}
    >
      No data for this period
    </div>
  );
}
