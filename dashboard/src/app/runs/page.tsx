import type { Metadata } from "next";

import { Badge } from "@/components/ui/badge";
import { EmptyState, KpiCard, KpiStrip, PageHeader, SectionHeading } from "@/components/ui/misc";
import { Pagination, pageSlice } from "@/components/ui/pagination";
import { HEALTH_TONE, HEALTH_WORDS, StatusLabel, type Tone } from "@/components/ui/status";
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
import { getCeFreshness, getGenerationRuns, type CeFreshnessRow } from "@/lib/ce-queries";
import { formatCount, formatDate, humanize } from "@/lib/format";
import { FRESHNESS_SLA, ageDays, judgeFreshness, type FreshnessTable } from "@/lib/health";
import { getMarketResearchFreshness } from "@/lib/queries";
import { getPmisFreshnessOnce } from "@/lib/shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Pipeline" };

/** passed/generated -> "72%" (or a dash when undefined). */
function rate(part: number | null, whole: number | null): string {
  if (part === null || whole === null || whole === 0) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

/** What each source holds, in the words used elsewhere in the dashboard. */
const SOURCE_NAMES: Record<FreshnessTable, string> = {
  campaign_registry: "Campaign registry",
  keyword_candidates: "Keyword candidates",
  keyword_rejects: "Rejected keywords",
  ad_copy_drafts: "Ad copy drafts",
  audience_angles: "Audience angles",
  creative_briefs: "Creative briefs",
  generation_runs: "Generation runs",
  kw_search_term_perf: "Search term performance",
  lead_quality_scores: "Lead quality scores",
  value_ledger: "Flagged and recovered spend",
  pmis_daily_segment_facts: "Daily spend and leads",
  social_trends: "Social trends",
  job_market_demand: "Job market demand",
};

function runTone(status: string | null): Tone {
  switch ((status ?? "").trim().toLowerCase()) {
    case "success":
      return "good";
    case "partial":
      return "warn";
    case "failed":
      return "bad";
    default:
      return "info";
  }
}

export default async function RunsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const [runs, ceFreshness, pmisLatest, research] = await Promise.all([
    getGenerationRuns(200),
    getCeFreshness(),
    getPmisFreshnessOnce(),
    getMarketResearchFreshness(),
  ]);

  const latestRunDate = runs.rows[0]?.run_date ?? null;
  const latestRows = runs.rows.filter((r) => r.run_date === latestRunDate);
  const latestGenerated = latestRows.reduce((sum, r) => sum + (r.candidates_generated ?? 0), 0);
  const latestPassed = latestRows.reduce((sum, r) => sum + (r.passed_filter ?? 0), 0);
  const latestFailed = latestRows.filter((r) => r.status === "failed").length;
  const latestPartial = latestRows.filter((r) => r.status === "partial").length;

  const sources: CeFreshnessRow[] = [
    { table: "pmis_daily_segment_facts", latest_date: pmisLatest },
    ...ceFreshness,
    ...research,
  ];
  const judged = judgeFreshness(sources);
  const behind = judged.filter((s) => s.health === "stale").length;
  const missing = judged.filter((s) => s.health === "unknown").length;

  const paged = pageSlice(runs.rows, Number(sp.page) || 1);

  return (
    <>
      <PageHeader
        title="Pipeline"
        description="Whether each data source is arriving on schedule, and what every content generation run produced."
      />

      <div className="space-y-8">
        <section>
          <SectionHeading
            title="Data sources"
            description={
              behind + missing === 0
                ? `All ${judged.length} sources are up to date.`
                : `${judged.length - behind - missing} of ${judged.length} sources are up to date, ${behind} behind schedule, ${missing} not reporting.`
            }
          />
          <TableScroll label="Generation runs">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Latest data</TableHead>
                  <TableHead numeric>Age</TableHead>
                  <TableHead>Expected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {judged.map((s) => {
                  const age = ageDays(s.latest_date);
                  const { cadence, slaDays } = FRESHNESS_SLA[s.table];
                  return (
                    <TableRow key={s.table}>
                      <TableCell>
                        <span className="font-medium text-foreground">{SOURCE_NAMES[s.table]}</span>
                        <span className="block font-mono text-xs text-muted">{s.table}</span>
                      </TableCell>
                      <TableCell>
                        <StatusLabel tone={HEALTH_TONE[s.health]}>{HEALTH_WORDS[s.health]}</StatusLabel>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(s.latest_date)}</TableCell>
                      <TableCell numeric>
                        {age === null ? "—" : `${Math.floor(age)} ${Math.floor(age) === 1 ? "day" : "days"}`}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted">
                        {humanize(cadence)}
                        {slaDays !== null ? `, late after ${slaDays} days` : ", no schedule"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableScroll>
        </section>

        <section>
          <SectionHeading
            title="Generation runs"
            description="One row per run and path (keywords, ad copy, audience angles), newest first."
          />
          {runs.error ? (
            <UnavailableBanner label="ce_generation_runs" error={runs.error} />
          ) : runs.rows.length === 0 ? (
            <EmptyState message="No generation runs recorded yet." />
          ) : (
            <>
              <KpiStrip className="mb-4">
                <KpiCard
                  label="Latest run"
                  value={formatDate(latestRunDate)}
                  hint={`${latestRows.length} ${latestRows.length === 1 ? "path" : "paths"}`}
                />
                <KpiCard label="Candidates generated" value={formatCount(latestGenerated)} hint="Latest run" />
                <KpiCard
                  label="Passed the filter"
                  value={formatCount(latestPassed)}
                  hint={`${rate(latestPassed, latestGenerated)} of candidates generated`}
                />
                <KpiCard
                  label="Paths with problems"
                  value={formatCount(latestFailed + latestPartial)}
                  accent={latestFailed > 0 ? "danger" : latestPartial > 0 ? "warning" : "default"}
                  hint={`${latestFailed} failed, ${latestPartial} partial`}
                />
              </KpiStrip>

              <TableScroll label="Data sources">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Run date</TableHead>
                      <TableHead>Path</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead numeric>Generated</TableHead>
                      <TableHead numeric>Passed</TableHead>
                      <TableHead numeric>Borderline</TableHead>
                      <TableHead numeric>Rejected</TableHead>
                      <TableHead numeric>Drop rate</TableHead>
                      <TableHead numeric>LLM calls</TableHead>
                      <TableHead numeric>Duration</TableHead>
                      <TableHead>Run ID</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paged.items.map((r, i) => (
                      <TableRow key={`${r.run_id}-${r.path}-${i}`}>
                        <TableCell className="whitespace-nowrap">{formatDate(r.run_date)}</TableCell>
                        <TableCell>
                          <Badge>{r.path ? humanize(r.path) : "—"}</Badge>
                        </TableCell>
                        <TableCell>
                          <StatusLabel tone={runTone(r.status)}>
                            {r.status ? humanize(r.status) : "Unknown"}
                          </StatusLabel>
                        </TableCell>
                        <TableCell numeric>{formatCount(r.candidates_generated)}</TableCell>
                        <TableCell numeric>{formatCount(r.passed_filter)}</TableCell>
                        <TableCell numeric>{formatCount(r.borderline)}</TableCell>
                        <TableCell numeric>{formatCount(r.rejected)}</TableCell>
                        <TableCell numeric>{rate(r.rejected, r.candidates_generated)}</TableCell>
                        <TableCell numeric>{formatCount(r.llm_calls)}</TableCell>
                        <TableCell numeric>
                          {r.duration_seconds !== null ? `${r.duration_seconds.toFixed(1)}s` : "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-xs text-muted">
                          {r.run_id}
                        </TableCell>
                        <TableCell className="min-w-56 max-w-96">
                          {r.notes ? (
                            <details className="text-[13px]">
                              <summary className="cursor-pointer text-secondary hover:text-foreground">
                                {r.notes.slice(0, 60)}
                                {r.notes.length > 60 ? "…" : ""}
                              </summary>
                              <pre className="scroll-thin mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-sunken p-3 font-mono text-xs leading-5 text-secondary">
                                {r.notes}
                              </pre>
                            </details>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableScroll>
              <Pagination page={paged.page} totalPages={paged.totalPages} total={runs.rows.length} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
