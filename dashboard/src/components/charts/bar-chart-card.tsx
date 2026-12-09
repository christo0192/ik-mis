import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCount } from "@/lib/format";

import { ChartEmpty } from "./chart-kit";

export interface BarDatum {
  /** Category name. */
  label: string;
  /** The value the bar is drawn from. */
  value: number;
  /** An optional second figure printed beside the value (a sub-count, an average). */
  secondary?: number;
}

interface BarChartCardProps {
  title: string;
  description?: string;
  data: BarDatum[];
  /** What `value` counts, for screen readers: "postings", "mentions". */
  valueName?: string;
  /** How to print `secondary` for one row, e.g. (n) => `${n} emerging`. */
  formatSecondary?: (secondary: number) => string;
  /**
   * When set, `secondary` is a sub-count of `value`, and rows where it makes up
   * at least half are drawn in the accent. The string names that group in the key.
   */
  highlightLabel?: string;
}

/**
 * A ranked list of categories with a bar each. Every value is printed, so the
 * chart needs no axis, no hover and no legend beyond the highlight key. A
 * highlighted row is also set in a heavier label and named for screen readers,
 * so the highlight never rests on the bar colour alone.
 */
export function BarChartCard({
  title,
  description,
  data,
  valueName = "count",
  formatSecondary,
  highlightLabel,
}: BarChartCardProps) {
  const max = data.reduce((m, d) => Math.max(m, d.value), 0);

  return (
    <Card className="h-full min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <ChartEmpty />
        ) : (
          <>
            {highlightLabel ? (
              <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-accent" />
                  {highlightLabel}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-sm bg-chart-bar" />
                  Other
                </span>
              </p>
            ) : null}
            <ul
              className={`grid items-center gap-x-3 gap-y-2 text-[13px] ${
                formatSecondary
                  ? "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]"
                  : "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
              }`}
            >
              {data.map((d, i) => {
                const highlighted = highlightLabel
                  ? (d.secondary ?? 0) >= d.value * 0.5 && d.value > 0
                  : false;
                const width = max > 0 ? Math.max((d.value / max) * 100, 1) : 0;
                return (
                  <li key={`${d.label}-${i}`} className="col-span-full grid grid-cols-subgrid items-center">
                    <span
                      className={`break-words ${highlighted ? "font-medium text-foreground" : "text-secondary"}`}
                    >
                      {d.label}
                    </span>
                    <span aria-hidden="true" className="h-2 rounded-sm bg-sunken">
                      <span
                        className={`block h-2 rounded-sm ${
                          highlightLabel && !highlighted ? "bg-chart-bar" : "bg-accent"
                        }`}
                        style={{ width: `${width}%` }}
                      />
                    </span>
                    <span className="whitespace-nowrap text-right text-foreground">
                      {formatCount(d.value)}
                      <span className="sr-only">
                        {" "}
                        {valueName}
                        {highlighted ? `, ${highlightLabel}` : ""}
                      </span>
                    </span>
                    {formatSecondary ? (
                      <span className="whitespace-nowrap text-right text-muted">
                        {d.secondary !== undefined ? formatSecondary(d.secondary) : ""}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
