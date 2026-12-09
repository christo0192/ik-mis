import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCount } from "@/lib/format";

import { ChartEmpty } from "./chart-kit";

export interface SplitDatum {
  label: string;
  value: number;
}

interface SplitChartCardProps {
  title: string;
  description?: string;
  data: SplitDatum[];
}

/**
 * How a total divides between categories: one row each, largest first, with
 * the share drawn as a bar and printed as a percentage beside the count.
 */
export function SplitChartCard({ title, description, data }: SplitChartCardProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const rows = [...data].sort((a, b) => b.value - a.value);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {rows.length === 0 || total === 0 ? (
          <ChartEmpty />
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2 text-[13px]">
            {rows.map((d, i) => {
              const share = (d.value / total) * 100;
              return (
                <li key={`${d.label}-${i}`} className="col-span-full grid grid-cols-subgrid items-center">
                  <span className="break-words text-secondary">{d.label}</span>
                  <span aria-hidden="true" className="h-2 rounded-sm bg-sunken">
                    <span
                      className="block h-2 rounded-sm bg-accent"
                      style={{ width: `${Math.max(share, 1)}%` }}
                    />
                  </span>
                  <span className="whitespace-nowrap text-right text-foreground">{Math.round(share)}%</span>
                  <span className="whitespace-nowrap text-right text-muted">{formatCount(d.value)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
