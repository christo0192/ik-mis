import type { Metadata } from "next";

import { BarChartCard } from "@/components/charts/bar-chart-card";
import { SplitChartCard } from "@/components/charts/split-chart-card";
import { EmptyState, ExtLink, SectionHeading } from "@/components/ui/misc";
import { Pagination, pageSlice } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { UnavailableBanner } from "@/components/ui/unavailable-banner";
import { attempt, firstError } from "@/lib/attempt";
import { formatCompact } from "@/lib/format";
import { getSocial, getSocialByCategory, getSocialBySource } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Social signals" };

export default async function SocialPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const [social, bySource, byCategory] = await Promise.all([
    attempt(getSocial, []),
    attempt(getSocialBySource, []),
    attempt(getSocialByCategory, []),
  ]);

  const chartError = firstError(bySource, byCategory);
  const sourceData = bySource.value.map((s) => ({
    label: s.source,
    value: s.count,
    secondary: s.avg_sentiment ?? undefined,
  }));
  const categoryData = byCategory.value.map((c) => ({ label: c.key, value: c.count }));
  const paged = pageSlice(social.value, Number(sp.page) || 1);

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading
          title="Social signals"
          description="What developer communities and forums were discussing in the latest research run."
        />
        {chartError ? (
          <UnavailableBanner label="social signal breakdowns" error={chartError} />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <BarChartCard
              title="Signals by source"
              description="Number of signals from each source, with the average sentiment out of 5."
              data={sourceData}
              valueName="signals"
              formatSecondary={(n) => `sentiment ${n.toFixed(1)}`}
            />
            <SplitChartCard
              title="Signals by category"
              description="Share of all signals."
              data={categoryData}
            />
          </div>
        )}
      </section>

      <section>
        <SectionHeading title="Signals" description="Ranked by engagement." />
        {social.error ? (
          <UnavailableBanner label="social signals" error={social.error} />
        ) : social.value.length === 0 ? (
          <EmptyState message="The latest research run has no social signals." />
        ) : (
          <>
            <TableScroll label="Social signals">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Source</TableHead>
                    <TableHead>Topic</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead numeric>Sentiment</TableHead>
                    <TableHead numeric>Engagement</TableHead>
                    <TableHead>Link</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.items.map((s, i) => (
                    <TableRow key={`${s.topic}-${i}`}>
                      <TableCell className="whitespace-nowrap font-medium text-foreground">
                        {s.source ?? "—"}
                      </TableCell>
                      <TableCell className="min-w-64 max-w-lg">{s.topic ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{s.category ?? "—"}</TableCell>
                      <TableCell numeric>{s.sentiment !== null ? `${s.sentiment} of 5` : "—"}</TableCell>
                      <TableCell numeric>{s.engagement ?? formatCompact(s.engagement_value)}</TableCell>
                      <TableCell>
                        <ExtLink href={s.reference_url} label="View" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
            <Pagination page={paged.page} totalPages={paged.totalPages} total={social.value.length} />
          </>
        )}
      </section>
    </div>
  );
}
