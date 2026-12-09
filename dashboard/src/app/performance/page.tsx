import type { Metadata } from "next";

import { SegmentTrendChart, type SegmentTrendPoint } from "@/components/charts/segment-trend-chart";
import { EmptyState, KpiCard, KpiStrip, PageHeader, SectionHeading } from "@/components/ui/misc";
import { Delta, StatusLabel } from "@/components/ui/status";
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
import { getLeadQualityScores } from "@/lib/ce-queries";
import { formatCount, formatDate, formatINR, formatRupees, humanize } from "@/lib/format";
import { compareSegments, describeSignal, formatMetricValue, metricLabel } from "@/lib/overview";
import { getPmisAnomalies, getPmisSegmentTrend } from "@/lib/pmis-queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Performance" };

/**
 * Performance page. Reads the anomaly engine's `pmis_*` tables (daily spend
 * and lead facts by segment, plus detected anomalies; see
 * src/lib/pmis-queries.ts) and this repo's `ce_lead_quality_scores`. A query
 * that cannot run renders <UnavailableBanner>, never a made-up zero.
 */
export default async function PerformancePage() {
  const [trend, anomalies, leadQuality] = await Promise.all([
    getPmisSegmentTrend(30),
    getPmisAnomalies(30),
    getLeadQualityScores(50),
  ]);

  // Pivot (date, segment, spend/iql) rows into one row per date with a
  // column per segment, for the multi-line trend charts.
  const segmentsSeen = new Set<string>();
  const spendByDate = new Map<string, SegmentTrendPoint>();
  const iqlByDate = new Map<string, SegmentTrendPoint>();
  for (const r of trend.rows) {
    segmentsSeen.add(r.segment);
    const spendRow = spendByDate.get(r.date) ?? { date: r.date };
    spendRow[r.segment] = r.spend;
    spendByDate.set(r.date, spendRow);

    const iqlRow = iqlByDate.get(r.date) ?? { date: r.date };
    iqlRow[r.segment] = r.iql;
    iqlByDate.set(r.date, iqlRow);
  }
  const segments = [...segmentsSeen].sort(compareSegments);
  const spendData = [...spendByDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  const iqlData = [...iqlByDate.values()].sort((a, b) => a.date.localeCompare(b.date));

  const firstDate = spendData[0]?.date ?? null;
  const latestDate = trend.rows.length > 0 ? trend.rows[trend.rows.length - 1].date : null;
  const latestRows = trend.rows.filter((r) => r.date === latestDate);
  const totalSpendLatest = latestRows.reduce((sum, r) => sum + (r.spend ?? 0), 0);
  const totalIqlLatest = latestRows.reduce((sum, r) => sum + (r.iql ?? 0), 0);
  const blendedCpiql = totalIqlLatest > 0 ? totalSpendLatest / totalIqlLatest : null;
  const totalSalesLatest = latestRows.reduce((sum, r) => sum + (r.sales ?? 0), 0);

  const criticalCount = anomalies.rows.filter((a) => (a.severity ?? "").toUpperCase() === "CRITICAL").length;
  const warningCount = anomalies.rows.filter((a) => (a.severity ?? "").toUpperCase() === "WARNING").length;
  const period = firstDate && latestDate ? `${formatDate(firstDate)} to ${formatDate(latestDate)}` : "Last 30 days";

  return (
    <>
      <PageHeader
        title="Performance"
        description="Daily spend and leads by segment, the signals from the latest anomaly run, and lead quality for the latest scored period."
      />

      <div className="space-y-8">
        {trend.error ? (
          <UnavailableBanner label="pmis_daily_segment_facts" error={trend.error} />
        ) : (
          <KpiStrip>
            <KpiCard label="Latest day" value={latestDate ? formatDate(latestDate) : "—"} />
            <KpiCard label="Spend, latest day" value={latestDate ? formatINR(totalSpendLatest) : "—"} />
            <KpiCard
              label="Leads (IQLs), latest day"
              value={latestDate ? formatCount(totalIqlLatest) : "—"}
              hint={
                latestDate
                  ? `${formatCount(totalSalesLatest)} sales on the same day`
                  : "No daily results recorded yet"
              }
            />
            <KpiCard
              label="Cost per lead, latest day"
              value={formatRupees(blendedCpiql)}
              hint="All segments together"
            />
          </KpiStrip>
        )}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <SegmentTrendChart
            title="Spend by segment"
            description={`Rupees per day, ${period}`}
            data={spendData}
            segments={segments}
            valuePrefix="₹"
            headingLevel={2}
          />
          <SegmentTrendChart
            title="Leads by segment"
            description={`IQLs per day, ${period}`}
            data={iqlData}
            segments={segments}
            headingLevel={2}
          />
        </div>

        <section id="signals" className="scroll-mt-6">
          <SectionHeading
            title="Signals"
            description={
              anomalies.error
                ? undefined
                : `Measures outside their usual range${anomalies.rows[0]?.run_date ? ` in the run of ${formatDate(anomalies.rows[0].run_date)}` : ""}: ${criticalCount} critical, ${warningCount} warning.`
            }
          />
          {anomalies.error ? (
            <UnavailableBanner label="pmis_anomaly_facts" error={anomalies.error} />
          ) : anomalies.rows.length === 0 ? (
            <EmptyState message="No segment is outside its baseline in the latest run." />
          ) : (
            <TableScroll label="Signals">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Segment</TableHead>
                    <TableHead>Measure</TableHead>
                    <TableHead numeric>Latest day</TableHead>
                    <TableHead numeric>Baseline</TableHead>
                    <TableHead numeric>Change</TableHead>
                    <TableHead>Scope</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {anomalies.rows.map((a, i) => {
                    const text = describeSignal(a);
                    return (
                      <TableRow key={`${a.entity}-${a.metric}-${i}`}>
                        <TableCell>
                          <StatusLabel tone={text.tone}>
                            {a.severity ? humanize(a.severity) : "Not judged"}
                            {!a.severityIsJudged && a.severity ? (
                              <span className="text-muted"> (candidate)</span>
                            ) : null}
                          </StatusLabel>
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-medium text-foreground">
                          {a.entity ?? "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {metricLabel(a.metric).replace(/^./, (c) => c.toUpperCase())}
                        </TableCell>
                        <TableCell numeric>{formatMetricValue(a.metric, a.yesterday)}</TableCell>
                        <TableCell numeric className="text-muted">
                          {formatMetricValue(a.metric, a.baseline_mean)}
                        </TableCell>
                        <TableCell numeric>
                          <Delta
                            change={a.pct_change}
                            goodWhen={
                              a.pct_change === null || (text.tone !== "good" && a.direction?.toLowerCase() !== "adverse")
                                ? undefined
                                : (text.tone === "good") === a.pct_change > 0
                                  ? "up"
                                  : "down"
                            }
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted">
                          {a.scope ? humanize(a.scope) : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableScroll>
          )}
        </section>

        <section>
          <SectionHeading
            title="Lead quality"
            description="Latest scored period. Cost per quality lead is left blank where there are no quality leads to divide by."
          />
          {leadQuality.error ? (
            <UnavailableBanner label="ce_lead_quality_scores" error={leadQuality.error} />
          ) : leadQuality.rows.length === 0 ? (
            <EmptyState message="No lead quality scores yet." />
          ) : (
            <TableScroll label="Lead quality by segment">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Segment</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead numeric>Leads</TableHead>
                    <TableHead numeric>Quality leads</TableHead>
                    <TableHead numeric>Quality rate</TableHead>
                    <TableHead numeric>Spend</TableHead>
                    <TableHead numeric>Cost per lead</TableHead>
                    <TableHead numeric>
                      Cost per
                      <br />
                      quality lead
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leadQuality.rows.map((r, i) => (
                    <TableRow key={`${r.segment}-${r.campaign_name}-${i}`}>
                      <TableCell>
                        <span className="font-medium text-foreground">{r.segment ?? "—"}</span>
                        {r.campaign_name && r.campaign_name !== r.segment ? (
                          <span className="block text-[13px] text-muted">{r.campaign_name}</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[13px] text-muted">
                        {formatDate(r.period_start)} to {formatDate(r.period_end)}
                      </TableCell>
                      <TableCell numeric>{formatCount(r.leads)}</TableCell>
                      <TableCell numeric>{formatCount(r.quality_leads)}</TableCell>
                      <TableCell numeric>
                        {r.quality_ratio !== null ? `${Math.round(r.quality_ratio * 100)}%` : "—"}
                      </TableCell>
                      <TableCell numeric>{formatINR(r.spend_inr)}</TableCell>
                      <TableCell numeric>{formatRupees(r.cpl_inr)}</TableCell>
                      {/* A null cost per quality lead prints as a dash, never as a zero. */}
                      <TableCell numeric className="font-medium text-foreground">
                        {formatRupees(r.cpql_inr)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
          )}
        </section>
      </div>
    </>
  );
}
