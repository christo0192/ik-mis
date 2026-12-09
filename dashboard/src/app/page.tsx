import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { DailySpendChart } from "@/components/charts/daily-spend-chart";
import { Sparkline } from "@/components/charts/sparkline";
import { Card } from "@/components/ui/card";
import { EmptyState, KpiCard, KpiStrip, PageHeader } from "@/components/ui/misc";
import { MoreLink, PanelHeader } from "@/components/ui/panel";
import {
  Delta,
  HEALTH_TONE,
  HEALTH_WORDS,
  StatusIcon,
  toneText,
  type Tone,
} from "@/components/ui/status";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UnavailableBanner } from "@/components/ui/unavailable-banner";
import {
  getCeFreshness,
  getLatestGenerationRunStatus,
  getLeadQualityScores,
  getSegmentsSummary,
  getUnregisteredCampaigns,
  getValueLedgerHeadline,
  type CeFreshnessRow,
} from "@/lib/ce-queries";
import { cn, formatCount, formatDate, formatINR, formatRupees } from "@/lib/format";
import { judgeFreshness, worstHealth, type Health } from "@/lib/health";
import {
  buildOverview,
  compareSignals,
  describeSignal,
  metricLabel,
  segmentColor,
  signalTone,
  writeHeadline,
} from "@/lib/overview";
import { getPmisAnomalies, getPmisSegmentTrend, type PmisAnomalyRow } from "@/lib/pmis-queries";
import { attempt } from "@/lib/attempt";
import { getExecPriorities, getMarketResearchFreshness, type ExecPriority } from "@/lib/queries";
import { getPmisFreshnessOnce, getReviewPressureOnce } from "@/lib/shell";

export const dynamic = "force-dynamic";


function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
}

/** A row in the "Needs attention" list: a status mark, a sentence, a line of detail, and where it leads. */
function AttentionRow({
  tone,
  status,
  title,
  detail,
  href,
}: {
  tone: Tone;
  /** The state in words for a screen reader; the icon carries it visually. */
  status: string;
  title: string;
  detail: string;
  href: string;
}) {
  return (
    <li className="border-t border-line-soft first:border-t-0">
      <Link
        href={href}
        className="grid grid-cols-[18px_minmax(0,1fr)_16px] items-start gap-3 px-6 py-3 transition-colors duration-150 hover:bg-raised"
      >
        <StatusIcon tone={tone} className="mt-px" />
        <span className="min-w-0">
          <span className="block font-medium text-foreground">
            <span className="sr-only">{status}: </span>
            {title}
          </span>
          <span className="block text-[13px] text-muted">{detail}</span>
        </span>
        <ChevronRight aria-hidden="true" strokeWidth={1.5} className="mt-0.5 h-4 w-4 text-muted" />
      </Link>
    </li>
  );
}

/** One stage of the research, generation, review, results loop. */
function Stage({
  step,
  name,
  fact,
  tone,
  state,
  href,
}: {
  step: number;
  name: string;
  fact: string;
  tone: Tone;
  state: string;
  href: string;
}) {
  return (
    <li className="bg-surface">
      <Link
        href={href}
        className="block h-full px-6 py-4 transition-colors duration-150 hover:bg-raised focus-visible:-outline-offset-2"
      >
        <span className="block text-xs leading-4 text-muted">
          {step}. {name}
        </span>
        <span className="mt-1 block font-medium text-foreground">{fact}</span>
        <span className={cn("mt-2 flex items-center gap-1.5 text-[13px]", toneText(tone))}>
          <StatusIcon tone={tone} className="h-4 w-4" />
          {state}
        </span>
      </Link>
    </li>
  );
}

export default async function OverviewPage() {
  const [
    trend,
    quality,
    anomalies,
    pressure,
    reviewSegments,
    ledger,
    unregistered,
    freshness,
    pmisLatest,
    runStatus,
    research,
    prioritiesRead,
  ] = await Promise.all([
    getPmisSegmentTrend(30),
    getLeadQualityScores(200),
    getPmisAnomalies(30),
    getReviewPressureOnce(),
    getSegmentsSummary(),
    getValueLedgerHeadline(),
    getUnregisteredCampaigns(),
    getCeFreshness(),
    getPmisFreshnessOnce(),
    getLatestGenerationRunStatus(),
    getMarketResearchFreshness(),
    // getExecPriorities throws on a failed read; the Overview degrades to a notice instead.
    attempt<ExecPriority[]>(getExecPriorities, []),
  ]);
  const priorities = { rows: prioritiesRead.value, error: prioritiesRead.error };

  const overview = buildOverview(trend.rows, quality.rows);
  const headline = anomalies.error ? writeHeadline(overview, []) : writeHeadline(overview, anomalies.rows);
  const firstDate = overview.dates[0] ?? null;
  const lastDate = overview.dates[overview.dates.length - 1] ?? null;
  const hasResults = !trend.error && overview.dates.length > 0;

  // ---- Signals: the anomaly run, most adverse first -------------------------
  const signals = [...anomalies.rows].sort(compareSignals);
  const signalRunDate = anomalies.rows[0]?.run_date ?? null;
  const signalBySegment = new Map<string, PmisAnomalyRow>();
  for (const s of signals) {
    const key = (s.entity ?? "").trim().toLowerCase();
    if (key && !signalBySegment.has(key)) signalBySegment.set(key, s);
  }

  // ---- Pipeline: every source judged on one clock reading -------------------
  const sources: CeFreshnessRow[] = [
    ...freshness,
    { table: "pmis_daily_segment_facts", latest_date: pmisLatest },
  ];
  const judged = judgeFreshness(sources);
  const healthOfTable = (table: string): Health =>
    judged.find((j) => j.table === table)?.health ?? "unknown";
  const dateOfTable = (table: string): string | null =>
    judged.find((j) => j.table === table)?.latest_date ?? null;
  const researchJudged = judgeFreshness(research);
  // Same set the Pipeline page lists, so the two counts agree.
  const sourceCount = judged.length + researchJudged.length;
  const freshCount = [...judged, ...researchJudged].filter((j) => j.health === "healthy").length;

  const researchHealth = worstHealth(researchJudged.map((r) => r.health));
  const researchDate = research.map((r) => r.latest_date).filter(Boolean).sort().pop() ?? null;

  const generationDate = dateOfTable("generation_runs");
  const generationHealth: Health =
    runStatus === "failed" ? "failed" : healthOfTable("generation_runs");
  const generationState =
    runStatus === "failed"
      ? "Latest run failed"
      : runStatus === "partial"
        ? "Latest run finished with steps incomplete"
        : HEALTH_WORDS[generationHealth];
  const generationTone: Tone =
    runStatus === "partial" && generationHealth === "healthy" ? "warn" : HEALTH_TONE[generationHealth];

  // The review count comes from three tables. With one or two unreachable the
  // total is a floor, not the count, and the page says so.
  const reviewKnown = pressure.unavailable.length < 3;
  const reviewPartial = reviewKnown && pressure.unavailable.length > 0;
  const atLeast = reviewPartial ? "At least " : "";
  const unchecked = [
    !reviewKnown ? "the review queue" : reviewPartial ? "part of the review queue" : null,
    unregistered.error ? "the campaign registry" : null,
    ledger.error ? "the waste ledger" : null,
  ].filter((x): x is string => x !== null);
  const performanceHealth = healthOfTable("pmis_daily_segment_facts");

  const ledgerRow = ledger.rows[0] ?? null;
  const pendingSegments = reviewSegments.rows.filter((s) => s.pending_count > 0);

  return (
    <>
      <PageHeader
        title="Overview"
        description={
          !hasResults
            ? "Spend, leads and lead quality by segment"
            : overview.scoredPeriod
              ? `Totals for ${formatDate(overview.scoredPeriod.start)} to ${formatDate(overview.scoredPeriod.end)}, daily figures for ${formatDate(firstDate)} to ${formatDate(lastDate)}`
              : `${formatDate(firstDate)} to ${formatDate(lastDate)}, all segments`
        }
      />

      {headline ? (
        <p className="mb-6 max-w-[46rem] text-balance text-2xl font-medium leading-8 tracking-[-0.01em] text-foreground">
          {headline.lead}
          {headline.exception ? <span className="text-warning"> {headline.exception}</span> : null}
        </p>
      ) : null}

      {trend.error ? (
        <div className="mb-5">
          <UnavailableBanner label="pmis_daily_segment_facts" error={trend.error} />
        </div>
      ) : null}

      {/* Headline figures */}
      <KpiStrip className="mb-5">
        <KpiCard
          label="Spend"
          value={hasResults || overview.scoredPeriod ? formatINR(overview.totals.spend) : "—"}
          hint={
            <span className="flex flex-wrap items-center gap-x-1.5">
              <Delta change={overview.spend7.change} />
              vs prior 7 days
            </span>
          }
        />
        <KpiCard
          label="Leads"
          value={formatCount(overview.totals.leads)}
          hint={
            <span className="flex flex-wrap items-center gap-x-1.5">
              <Delta change={overview.leads7.change} />
              vs prior 7 days
            </span>
          }
        />
        <KpiCard
          label="Quality leads"
          value={formatCount(overview.totals.qualityLeads)}
          hint={
            overview.totals.qualityRate !== null
              ? `${(overview.totals.qualityRate * 100).toFixed(1)}% of all leads`
              : "Lead quality has not been scored yet"
          }
        />
        <KpiCard
          label="Cost per quality lead"
          value={formatRupees(overview.totals.cpql)}
          hint={
            <span className="flex flex-wrap items-center gap-x-1.5">
              Cost per lead
              <Delta change={overview.costPerLead7.change} goodWhen="down" />
              vs prior 7 days
            </span>
          }
        />
      </KpiStrip>

      {/* Daily spend beside what needs attention */}
      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_384px]">
        <Card className="min-w-0">
          <PanelHeader title="Daily spend" description="All segments, rupees per day">
            <ul className="flex gap-4 text-xs text-muted">
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-accent" />
                Last 7 days
              </li>
              <li className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-chart-bar" />
                Earlier
              </li>
            </ul>
          </PanelHeader>
          <div className="px-6 pb-5 pt-4">
            <DailySpendChart
              data={overview.dates.map((date, i) => ({ date, spend: overview.dailySpend[i] }))}
            />
          </div>
        </Card>

        <Card>
          <PanelHeader
            title="Needs attention"
            description={signalRunDate ? `Signals from ${formatDate(signalRunDate)}` : undefined}
          >
            <MoreLink href="/performance#signals">All signals</MoreLink>
          </PanelHeader>
          <ul className="py-2">
            {anomalies.error ? (
              <li className="px-6 py-3 text-[13px] text-muted">
                Signals could not be read, so none are listed here.
              </li>
            ) : signals.length === 0 ? (
              <li className="px-6 py-3 text-[13px] text-muted">
                No segment is outside its baseline in the latest run.
              </li>
            ) : (
              signals.slice(0, 3).map((s, i) => {
                const text = describeSignal(s);
                return (
                  <AttentionRow
                    key={`${s.entity}-${s.metric}-${i}`}
                    tone={text.tone}
                    status={text.status}
                    title={text.title}
                    detail={text.detail}
                    href="/performance#signals"
                  />
                );
              })
            )}
            {reviewKnown && pressure.total > 0 ? (
              <AttentionRow
                tone="waiting"
                status="Waiting"
                title={`${atLeast}${plural(pressure.total, "item")} waiting for review`}
                detail={`${plural(pressure.keywordCandidates, "keyword")}, ${pressure.adCopyDrafts.toLocaleString("en-IN")} ad copy, ${plural(pressure.audienceAngles, "audience angle")}`}
                href="/generation?status=proposed"
              />
            ) : null}
            {!unregistered.error && unregistered.rows.length > 0 ? (
              <AttentionRow
                tone="warn"
                status="Warning"
                title={`${plural(unregistered.rows.length, "campaign")} missing from the registry`}
                detail="Their results cannot be attributed to a program until they are registered"
                href="/registry?unregistered=1"
              />
            ) : null}
            {ledgerRow && ledgerRow.flaggedInrLatestRun ? (
              <AttentionRow
                tone="info"
                status="Note"
                title={`${formatINR(ledgerRow.flaggedInrLatestRun)} of spend flagged as waste`}
                detail={`From the ${formatDate(ledgerRow.latestRunDate)} keyword run, ${
                  ledgerRow.realizedInrToDate
                    ? `${formatINR(ledgerRow.realizedInrToDate)} recovered so far`
                    : "nothing recorded as recovered yet"
                }`}
                href="/runs"
              />
            ) : null}
            {unchecked.length > 0 ? (
              <li className="border-t border-line-soft px-6 py-3 text-[13px] text-muted">
                Could not be checked: {unchecked.join(", ")}.
              </li>
            ) : null}
          </ul>
        </Card>
      </div>

      {/* Segment ledger */}
      <Card className="mb-5">
        <PanelHeader
          title="Segments"
          description={
            overview.scoredPeriod
              ? `Ranked by spend, ${formatDate(overview.scoredPeriod.start)} to ${formatDate(overview.scoredPeriod.end)}`
              : "Ranked by spend"
          }
        >
          <MoreLink href="/performance">Open Performance</MoreLink>
        </PanelHeader>
        {quality.error ? (
          <div className="px-6 pt-4">
            <UnavailableBanner label="ce_lead_quality_scores" error={quality.error} />
          </div>
        ) : null}
        {overview.segments.length === 0 ? (
          <div className="p-6">
            <EmptyState message="No segment results to show yet." />
          </div>
        ) : (
          <div
            role="region"
            aria-label="Segments"
            tabIndex={0}
            className="scroll-thin relative mt-2 overflow-x-auto focus-visible:-outline-offset-2"
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Segment</TableHead>
                  <TableHead numeric>Spend</TableHead>
                  <TableHead numeric>Share of spend</TableHead>
                  <TableHead numeric>Leads</TableHead>
                  <TableHead numeric>Quality leads</TableHead>
                  <TableHead numeric>Quality rate</TableHead>
                  <TableHead numeric>
                    Cost per
                    <br />
                    quality lead
                  </TableHead>
                  <TableHead numeric>
                    Daily spend,
                    <br />
                    {overview.dates.length} days
                  </TableHead>
                  <TableHead numeric>
                    Spend, last 7 days
                    <br />
                    vs prior 7
                  </TableHead>
                  <TableHead>Signal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.segments.map((s) => {
                  const sig = signalBySegment.get(s.segment.trim().toLowerCase());
                  const sigTone = sig ? signalTone(sig) : null;
                  const sigPct = sig && sig.pct_change !== null ? Math.round(Math.abs(sig.pct_change)) : 0;
                  return (
                    <TableRow key={s.segment}>
                      <TableCell rowHeader className="whitespace-nowrap font-medium text-foreground">
                        <span
                          aria-hidden="true"
                          className="mr-2.5 inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: segmentColor(s.segment) }}
                        />
                        {s.segment}
                      </TableCell>
                      <TableCell numeric>
                        {formatINR(s.spend)}
                        {s.share === null ? (
                          <span className="block text-xs text-muted">
                            {overview.dates.length} days, not scored
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell numeric>
                        {s.share === null ? (
                          "—"
                        ) : (
                          <span className="inline-flex items-center justify-end gap-2">
                            {Math.round(s.share * 100)}%
                            <span
                              aria-hidden="true"
                              className="block h-1 w-14 overflow-hidden rounded-sm bg-sunken"
                            >
                              <span
                                className="block h-1 rounded-sm bg-secondary"
                                style={{ width: `${Math.max(s.share * 100, 2)}%` }}
                              />
                            </span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell numeric>{formatCount(s.leads)}</TableCell>
                      <TableCell numeric>{formatCount(s.qualityLeads)}</TableCell>
                      <TableCell numeric>
                        {s.qualityRate !== null ? `${Math.round(s.qualityRate * 100)}%` : "—"}
                      </TableCell>
                      <TableCell numeric className="font-medium text-foreground">
                        {formatRupees(s.cpql)}
                      </TableCell>
                      <TableCell numeric>
                        <Sparkline
                          values={s.series}
                          label={`Daily spend over ${s.series.length} days, ${formatRupees(s.series[s.series.length - 1])} on the latest day`}
                        />
                      </TableCell>
                      <TableCell numeric>
                        <Delta change={s.spend7.change} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-[13px]">
                        {sig && sigTone ? (
                          <span className={cn("inline-flex items-center gap-1.5", toneText(sigTone))}>
                            <StatusIcon tone={sigTone} className="h-4 w-4" />
                            <span className="sr-only">{describeSignal(sig).status}: </span>
                            {metricLabel(sig.metric).replace(/^./, (c) => c.toUpperCase())}
                            {sig.pct_change !== null && sigPct > 0
                              ? ` ${sig.pct_change > 0 ? "+" : "−"}${sigPct}%`
                              : ""}
                          </span>
                        ) : (
                          <span className="text-muted">
                            {anomalies.error ? "Not available" : "No signal"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow>
                  <TableCell className="border-t border-border bg-raised font-semibold text-foreground">
                    All segments
                  </TableCell>
                  <TableCell numeric className="border-t border-border bg-raised font-semibold text-foreground">
                    {formatINR(overview.totals.spend)}
                  </TableCell>
                  <TableCell className="border-t border-border bg-raised" />
                  <TableCell numeric className="border-t border-border bg-raised font-semibold text-foreground">
                    {formatCount(overview.totals.leads)}
                  </TableCell>
                  <TableCell numeric className="border-t border-border bg-raised font-semibold text-foreground">
                    {formatCount(overview.totals.qualityLeads)}
                  </TableCell>
                  <TableCell numeric className="border-t border-border bg-raised font-semibold text-foreground">
                    {overview.totals.qualityRate !== null
                      ? `${Math.round(overview.totals.qualityRate * 100)}%`
                      : "—"}
                  </TableCell>
                  <TableCell numeric className="border-t border-border bg-raised font-semibold text-foreground">
                    {formatRupees(overview.totals.cpql)}
                  </TableCell>
                  <TableCell className="border-t border-border bg-raised" />
                  <TableCell numeric className="border-t border-border bg-raised">
                    <Delta change={overview.spend7.change} />
                  </TableCell>
                  <TableCell className="border-t border-border bg-raised" />
                </TableRow>
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* Waiting on people, and what the market research says */}
      <div className="mb-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <PanelHeader
            title="Waiting for review"
            description={
              !reviewKnown
                ? undefined
                : reviewSegments.error
                  ? `${atLeast}${plural(pressure.total, "item")}`
                  : `${atLeast}${plural(pressure.total, "item")} across ${plural(pendingSegments.length, "segment")}`
            }
          >
            <MoreLink href="/generation?status=proposed">Open queue</MoreLink>
          </PanelHeader>
          {reviewSegments.error ? (
            <div className="px-6 pb-5 pt-4">
              <UnavailableBanner label="review queue" error={reviewSegments.error} />
            </div>
          ) : pendingSegments.length === 0 ? (
            <p className="px-6 pb-5 pt-4 text-[13px] text-muted">Nothing is waiting for a decision.</p>
          ) : (
            <div
              role="region"
              aria-label="Waiting for review, by segment"
              tabIndex={0}
              className="scroll-thin relative mt-2 overflow-x-auto focus-visible:-outline-offset-2"
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Segment</TableHead>
                    <TableHead numeric>Campaigns</TableHead>
                    <TableHead numeric>Waiting</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingSegments.map((s) => (
                    <TableRow key={s.segment}>
                      <TableCell rowHeader className="font-medium text-foreground">
                        <span
                          aria-hidden="true"
                          className="mr-2.5 inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: segmentColor(s.segment) }}
                        />
                        <Link
                          href={`/generation/${encodeURIComponent(s.segment)}`}
                          className="underline decoration-[var(--chart-axis)] underline-offset-4 transition-colors duration-150 hover:decoration-foreground"
                        >
                          {s.segment}
                        </Link>
                      </TableCell>
                      <TableCell numeric>{formatCount(s.campaign_count)}</TableCell>
                      <TableCell numeric className="font-medium text-foreground">
                        {formatCount(s.pending_count)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>

        <Card>
          <PanelHeader
            title="Market priorities"
            description={
              priorities.rows[0]?.run_date
                ? `Research run of ${formatDate(priorities.rows[0].run_date)}`
                : undefined
            }
          >
            <MoreLink href="/intelligence">
              {priorities.rows.length > 0 ? `All ${priorities.rows.length}` : "Open"}
            </MoreLink>
          </PanelHeader>
          {priorities.error ? (
            <div className="px-6 pb-5 pt-4">
              <UnavailableBanner label="executive_summary" error={priorities.error} />
            </div>
          ) : priorities.rows.length === 0 ? (
            <p className="px-6 pb-5 pt-4 text-[13px] text-muted">
              The latest research run has no ranked priorities.
            </p>
          ) : (
            <ol className="py-2">
              {priorities.rows.slice(0, 3).map((p, i) => (
                <li
                  key={p.rank ?? i}
                  className="grid grid-cols-[24px_minmax(0,1fr)] gap-3 border-t border-line-soft px-6 py-3 first:border-t-0"
                >
                  <span className="text-[13px] font-medium text-muted">{p.rank ?? i + 1}</span>
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground">
                      {p.direction ?? "Untitled priority"}
                    </span>
                    {p.actionable_insight ? (
                      <span className="line-clamp-2 text-[13px] text-muted">{p.actionable_insight}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {/* The loop: research feeds generation, people review, results come back */}
      <Card className="overflow-hidden">
        <PanelHeader
          title="How the system is running"
          description={`${freshCount} of ${sourceCount} data sources are up to date`}
        >
          <MoreLink href="/runs">Pipeline</MoreLink>
        </PanelHeader>
        <ol className="mt-4 grid gap-px border-t border-line-soft bg-line-soft sm:grid-cols-2 xl:grid-cols-4">
          <Stage
            step={1}
            name="Research"
            fact={researchDate ? `Refreshed ${formatDate(researchDate)}` : "No research run recorded"}
            tone={HEALTH_TONE[researchHealth]}
            state={HEALTH_WORDS[researchHealth]}
            href="/intelligence"
          />
          <Stage
            step={2}
            name="Generation"
            fact={generationDate ? `Last run ${formatDate(generationDate)}` : "No run recorded"}
            tone={generationTone}
            state={generationState}
            href="/runs"
          />
          <Stage
            step={3}
            name="Review"
            fact={
              !reviewKnown
                ? "Queue could not be read"
                : reviewPartial && pressure.total === 0
                  ? "Part of the queue could not be read"
                  : `${atLeast}${plural(pressure.total, "item")} waiting`
            }
            tone={!reviewKnown ? "waiting" : pressure.total > 0 || reviewPartial ? "waiting" : "good"}
            state={
              !reviewKnown
                ? "Not reporting"
                : pressure.total > 0
                  ? "Needs a decision"
                  : reviewPartial
                    ? "Count is incomplete"
                    : "Nothing waiting"
            }
            href="/generation?status=proposed"
          />
          <Stage
            step={4}
            name="Performance"
            fact={pmisLatest ? `Spend and leads through ${formatDate(pmisLatest)}` : "No spend data recorded"}
            tone={HEALTH_TONE[performanceHealth]}
            state={HEALTH_WORDS[performanceHealth]}
            href="/performance"
          />
        </ol>
      </Card>

      <p className="mt-4 max-w-[80ch] text-xs leading-5 text-muted">
        Spend, leads, quality leads and cost per quality lead come from the lead quality scores for
        the period shown above the segment table. A segment with no scores yet shows its daily
        spend instead and is left out of the totals and the shares. The 7-day comparisons and the
        chart use daily spend and daily IQLs. How a quality lead is defined is set in the scoring
        pipeline, not on this page.
      </p>
    </>
  );
}
