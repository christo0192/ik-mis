import type { Metadata } from "next";
import Link from "next/link";

import { ApproveRejectButtons } from "@/components/approve-reject-buttons";
import { ExpandableRow } from "@/components/expandable-row";
import { QueryTabs } from "@/components/query-tabs";
import {
  BodyText,
  CampaignGroupRow,
  contiguousByCampaign,
  DetailItem,
  groupByCampaign,
  stableKeys,
} from "@/components/review/parts";
import { StatusFilterChips } from "@/components/status-filter-chips";
import { Badge, sourceLabel, sourceVariant, statusVariant, verdictVariant } from "@/components/ui/badge";
import { EmptyState, PageHeader, chipClass } from "@/components/ui/misc";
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
import {
  getAdCopyDrafts,
  getAudienceAngles,
  getCampaignSpendMap,
  getKeywordCandidates,
  getKeywordRejects,
  getSegmentsSummary,
  sortRowsByCampaignSpend,
} from "@/lib/ce-queries";
import { listExportFiles, resolveExportsDir } from "@/lib/exports-dir";
import { formatCount, formatDate, humanize } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Review queue" };

const TAB_VALUES = ["keywords", "copy", "angles", "rejects"] as const;
type TabValue = (typeof TAB_VALUES)[number];

const STATUS_OPTIONS = [
  { value: "proposed", label: "Proposed" },
  { value: "needs_review", label: "Needs review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "launched", label: "Launched" },
];

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function StatusBadge({ status }: { status: string | null }) {
  return <Badge variant={statusVariant(status)}>{status ? humanize(status) : "No status"}</Badge>;
}

/** Empty first header cell above the row toggles. */
function ToggleHead() {
  return (
    <th scope="col" className="w-10 border-b border-border">
      <span className="sr-only">Details</span>
    </th>
  );
}

export default async function GenerationPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const tab: TabValue = TAB_VALUES.includes(sp.tab as TabValue) ? (sp.tab as TabValue) : "keywords";
  const status = sp.status || undefined;

  const [segments, keywords, drafts, angles, rejects, campaignSpend] = await Promise.all([
    getSegmentsSummary(),
    getKeywordCandidates({ status }),
    getAdCopyDrafts({ status }),
    getAudienceAngles({ status }),
    getKeywordRejects(),
    getCampaignSpendMap(),
  ]);

  // Highest-spending campaigns first across all four sections, a stable sort
  // over each query's own order. Campaigns without a spend row all tie, so the
  // rows are then gathered campaign by campaign: a campaign never repeats its
  // heading further down or on a later page.
  const sortedKeywords = contiguousByCampaign(sortRowsByCampaignSpend(keywords.rows, campaignSpend));
  const sortedDrafts = contiguousByCampaign(sortRowsByCampaignSpend(drafts.rows, campaignSpend));
  const sortedAngles = contiguousByCampaign(sortRowsByCampaignSpend(angles.rows, campaignSpend));
  const sortedRejects = contiguousByCampaign(sortRowsByCampaignSpend(rejects.rows, campaignSpend));
  // An empty map means the spend table gave nothing, not that every campaign spent nothing.
  const spendKnown = campaignSpend.size > 0;

  const exportsAvailable = resolveExportsDir() !== null;
  const exportFiles = tab === "rejects" ? listExportFiles() : [];
  const currentPage = Number(sp.page) || 1;
  const pagedKeywords = pageSlice(sortedKeywords, currentPage);
  const pagedDrafts = pageSlice(sortedDrafts, currentPage);
  const pagedAngles = pageSlice(sortedAngles, currentPage);
  const pagedRejects = pageSlice(sortedRejects, currentPage);

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Keywords, ad copy and audience angles proposed by the generation pipeline, highest-spending campaigns first. Approving or rejecting an item saves straight to BigQuery."
      />

      <div className="space-y-5">
        {segments.error ? (
          <UnavailableBanner label="segment list" error={segments.error} />
        ) : null}
        {segments.rows.length > 0 ? (
          <nav aria-label="Browse by segment" className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[13px] text-muted">By segment</span>
            {segments.rows.map((s) => (
              <Link
                key={s.segment}
                href={`/generation/${encodeURIComponent(s.segment)}`}
                className={chipClass(false)}
              >
                {s.segment}
                <span className="text-muted">
                  <span className="sr-only">, </span>
                  {s.pending_count > 0
                    ? `${formatCount(s.pending_count)} waiting`
                    : `${formatCount(s.campaign_count)} ${s.campaign_count === 1 ? "campaign" : "campaigns"}`}
                </span>
              </Link>
            ))}
          </nav>
        ) : null}

        <QueryTabs
          defaultValue="keywords"
          ariaLabel="Content type"
          options={[
            { value: "keywords", label: "Keywords", count: keywords.error ? undefined : keywords.rows.length },
            { value: "copy", label: "Ad copy", count: drafts.error ? undefined : drafts.rows.length },
            { value: "angles", label: "Audience angles", count: angles.error ? undefined : angles.rows.length },
            { value: "rejects", label: "Rejected keywords", count: rejects.error ? undefined : rejects.rows.length },
          ]}
        />

        {tab !== "rejects" ? <StatusFilterChips options={STATUS_OPTIONS} /> : null}

        {tab === "keywords" ? (
          keywords.error ? (
            <UnavailableBanner label="ce_keyword_candidates" error={keywords.error} />
          ) : keywords.rows.length === 0 ? (
            <EmptyState message="No keyword candidates in the latest run match this filter." />
          ) : (
            <div>
              <TableScroll label="Keywords for review">
                <Table className="[&_tbody_td]:align-top [&_tbody_th]:align-top">
                  <TableHeader>
                    <TableRow>
                      <ToggleHead />
                      <TableHead>Keyword</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead numeric>
                        Searches
                        <br />
                        per month
                      </TableHead>
                      <TableHead>Competition</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Relevance</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  {groupByCampaign(pagedKeywords.items).map(([campaign, rows]) => {
                    const keys = stableKeys(rows, (k) => `${k.run_id}|${k.keyword}|${k.match_type}`);
                    return (
                      <TableBody key={campaign}>
                        <CampaignGroupRow
                          colSpan={9}
                          campaign={campaign}
                          segment={rows[0].segment}
                          spend={campaignSpend.get(campaign)}
                          spendKnown={spendKnown}
                          count={rows.length}
                          noun="keyword"
                        />
                        {rows.map((k, i) => (
                          <ExpandableRow
                            key={keys[i]}
                            colSpan={9}
                            label={k.keyword}
                            detail={
                              <dl className="grid gap-x-8 gap-y-4 md:grid-cols-3">
                                <DetailItem label="Why the filter gave this verdict">
                                  {k.filter_reason ?? "No reason recorded"}
                                </DetailItem>
                                <DetailItem label="Signal it came from">
                                  {k.source_signal ?? "No signal recorded"}
                                </DetailItem>
                                <DetailItem label="Top of page bid">
                                  {k.top_of_page_bid_low_inr !== null && k.top_of_page_bid_high_inr !== null
                                    ? `₹${k.top_of_page_bid_low_inr.toFixed(0)} to ₹${k.top_of_page_bid_high_inr.toFixed(0)}`
                                    : "Not available from Keyword Planner"}
                                </DetailItem>
                              </dl>
                            }
                          >
                            <TableCell rowHeader className="min-w-56 font-medium text-foreground">
                              {k.keyword}
                              {k.match_type ? (
                                <span className="ml-2 font-normal text-muted">
                                  {humanize(k.match_type)} match
                                </span>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Badge variant={sourceVariant(k.keyword_source)}>
                                {sourceLabel(k.keyword_source)}
                              </Badge>
                            </TableCell>
                            <TableCell numeric>
                              {formatCount(k.avg_monthly_searches)}
                              {k.demand_flag === "no_planner_volume" ? (
                                <span className="block text-xs text-muted">No Planner volume</span>
                              ) : null}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {k.competition ? humanize(k.competition) : "—"}
                              {k.top_of_page_bid_low_inr !== null && k.top_of_page_bid_high_inr !== null ? (
                                <span className="block text-xs text-muted">
                                  Bid ₹{k.top_of_page_bid_low_inr.toFixed(0)} to ₹
                                  {k.top_of_page_bid_high_inr.toFixed(0)}
                                </span>
                              ) : null}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              {k.kind === "negative" ? <Badge>Negative</Badge> : humanize(k.kind ?? "new")}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <Badge variant={verdictVariant(k.relevance_verdict)}>
                                {k.relevance_verdict ? humanize(k.relevance_verdict) : "Not judged"}
                              </Badge>
                              {k.relevance_score !== null ? (
                                <span className="ml-2 text-[13px] text-muted">
                                  {k.relevance_score.toFixed(2)}
                                </span>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={k.status} />
                            </TableCell>
                            <TableCell>
                              <ApproveRejectButtons
                                table="keyword_candidates"
                                status={k.status}
                                label={k.keyword}
                                where={{
                                  run_date: k.run_date ?? "",
                                  run_id: k.run_id ?? "",
                                  campaign_name: k.campaign_name,
                                  keyword: k.keyword,
                                }}
                              />
                            </TableCell>
                          </ExpandableRow>
                        ))}
                      </TableBody>
                    );
                  })}
                </Table>
              </TableScroll>
              <Pagination
                page={pagedKeywords.page}
                totalPages={pagedKeywords.totalPages}
                total={keywords.rows.length}
                params={{ tab, status }}
              />
            </div>
          )
        ) : null}

        {tab === "copy" ? (
          drafts.error ? (
            <UnavailableBanner label="ce_ad_copy_drafts" error={drafts.error} />
          ) : drafts.rows.length === 0 ? (
            <EmptyState message="No ad copy drafts in the latest run match this filter." />
          ) : (
            <div>
              <TableScroll label="Ad copy drafts for review">
                <Table className="[&_tbody_td]:align-top [&_tbody_th]:align-top">
                  <TableHeader>
                    <TableRow>
                      <ToggleHead />
                      <TableHead>Headline or subject</TableHead>
                      <TableHead>Description and call to action</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  {groupByCampaign(pagedDrafts.items).map(([campaign, rows]) => {
                    const keys = stableKeys(rows, (d) => `${d.run_id}|${d.asset_id}`);
                    return (
                      <TableBody key={campaign}>
                        <CampaignGroupRow
                          colSpan={6}
                          campaign={campaign}
                          segment={rows[0].segment}
                          platform={rows[0].platform}
                          spend={campaignSpend.get(campaign)}
                          spendKnown={spendKnown}
                          count={rows.length}
                          noun="draft"
                        />
                        {rows.map((d, i) => (
                          <ExpandableRow
                            key={keys[i]}
                            colSpan={6}
                            label={d.subject ?? d.headline ?? d.asset_id}
                            // A LinkedIn message has to be read in full before it can be judged, so it starts open.
                            defaultOpen={Boolean(d.linkedin_format)}
                            detail={
                              <dl className="grid gap-x-8 gap-y-4 md:grid-cols-3">
                                {d.linkedin_format ? (
                                  <DetailItem label="Message body" className="md:col-span-2">
                                    <BodyText>{d.body ?? "No body recorded"}</BodyText>
                                  </DetailItem>
                                ) : (
                                  <DetailItem label="Description" className="md:col-span-2">
                                    {d.description ?? "No description recorded"}
                                  </DetailItem>
                                )}
                                <DetailItem label="Signal it came from">
                                  {d.source_signal ?? "No signal recorded"}
                                </DetailItem>
                              </dl>
                            }
                          >
                            <TableCell rowHeader className="min-w-64 max-w-md font-medium text-foreground">
                              {d.linkedin_format ? (
                                <>
                                  <Badge className="mr-2 align-middle">
                                    {d.linkedin_format === "conversation" ? "Conversation ad" : "InMail"}
                                  </Badge>
                                  {d.subject ?? "No subject"}
                                </>
                              ) : (
                                (d.headline ?? "—")
                              )}
                            </TableCell>
                            <TableCell className="min-w-56 max-w-sm">
                              <span className="line-clamp-2">{d.description ?? "—"}</span>
                              {d.cta ? (
                                <span className="mt-1 block text-[13px] text-muted">
                                  Call to action: {d.cta}
                                </span>
                              ) : null}
                            </TableCell>
                            <TableCell>
                              <Link
                                href={`/generation/${encodeURIComponent(d.segment ?? "Unknown")}/${encodeURIComponent(d.campaign_name)}/${encodeURIComponent(d.asset_id)}`}
                                className="break-all font-mono text-xs text-accent hover:underline"
                              >
                                {d.asset_id}
                              </Link>
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={d.status} />
                            </TableCell>
                            <TableCell>
                              <ApproveRejectButtons
                                table="ad_copy_drafts"
                                status={d.status}
                                label={d.subject ?? d.headline ?? d.asset_id}
                                where={{
                                  run_date: d.run_date ?? "",
                                  run_id: d.run_id ?? "",
                                  campaign_name: d.campaign_name,
                                  asset_id: d.asset_id,
                                }}
                              />
                            </TableCell>
                          </ExpandableRow>
                        ))}
                      </TableBody>
                    );
                  })}
                </Table>
              </TableScroll>
              <Pagination
                page={pagedDrafts.page}
                totalPages={pagedDrafts.totalPages}
                total={drafts.rows.length}
                params={{ tab, status }}
              />
            </div>
          )
        ) : null}

        {tab === "angles" ? (
          angles.error ? (
            <UnavailableBanner label="ce_audience_angles" error={angles.error} />
          ) : angles.rows.length === 0 ? (
            <EmptyState message="No audience angles in the latest run match this filter." />
          ) : (
            <div>
              <TableScroll label="Audience angles for review">
                <Table className="[&_tbody_td]:align-top [&_tbody_th]:align-top">
                  <TableHeader>
                    <TableRow>
                      <ToggleHead />
                      <TableHead>Angle</TableHead>
                      <TableHead>Persona</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  {groupByCampaign(pagedAngles.items).map(([campaign, rows]) => {
                    const keys = stableKeys(rows, (a) => `${a.run_id}|${a.asset_id}`);
                    return (
                      <TableBody key={campaign}>
                        <CampaignGroupRow
                          colSpan={6}
                          campaign={campaign}
                          segment={rows[0].segment}
                          platform={rows[0].platform}
                          spend={campaignSpend.get(campaign)}
                          spendKnown={spendKnown}
                          count={rows.length}
                          noun="angle"
                        />
                        {rows.map((a, i) => (
                          <ExpandableRow
                            key={keys[i]}
                            colSpan={6}
                            label={a.angle_name ?? a.asset_id}
                            detail={
                              <dl className="grid gap-x-8 gap-y-4 md:grid-cols-3">
                                <DetailItem label="Angle in full" className="md:col-span-2">
                                  {a.angle_description ?? "No description recorded"}
                                </DetailItem>
                                <DetailItem label="Signal it came from">
                                  {a.source_signal ?? "No signal recorded"}
                                </DetailItem>
                              </dl>
                            }
                          >
                            <TableCell rowHeader className="min-w-64 max-w-md">
                              <span className="block font-medium text-foreground">{a.angle_name}</span>
                              {a.angle_description ? (
                                <span className="mt-0.5 line-clamp-2 text-[13px] font-normal text-muted">
                                  {a.angle_description}
                                </span>
                              ) : null}
                            </TableCell>
                            <TableCell className="min-w-40 max-w-xs">{a.persona ?? "—"}</TableCell>
                            <TableCell>
                              <Link
                                href={`/generation/${encodeURIComponent(a.segment ?? "Unknown")}/${encodeURIComponent(a.campaign_name)}/${encodeURIComponent(a.asset_id)}`}
                                className="break-all font-mono text-xs text-accent hover:underline"
                              >
                                {a.asset_id}
                              </Link>
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={a.status} />
                            </TableCell>
                            <TableCell>
                              <ApproveRejectButtons
                                table="audience_angles"
                                status={a.status}
                                label={a.angle_name ?? a.asset_id}
                                where={{
                                  run_date: a.run_date ?? "",
                                  run_id: a.run_id ?? "",
                                  campaign_name: a.campaign_name,
                                  asset_id: a.asset_id,
                                }}
                              />
                            </TableCell>
                          </ExpandableRow>
                        ))}
                      </TableBody>
                    );
                  })}
                </Table>
              </TableScroll>
              <Pagination
                page={pagedAngles.page}
                totalPages={pagedAngles.totalPages}
                total={angles.rows.length}
                params={{ tab, status }}
              />
            </div>
          )
        ) : null}

        {tab === "rejects" ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-border bg-surface px-6 py-5">
              <h2 className="text-[15px] font-semibold leading-5 text-foreground">
                Negative keyword exports
              </h2>
              {!exportsAvailable ? (
                <p className="mt-1 max-w-[72ch] text-[13px] text-muted">
                  The exports folder cannot be reached from this deployment. CSV downloads are only
                  available when the dashboard runs alongside the pipeline&apos;s local{" "}
                  <code className="font-mono text-xs">generation/exports/</code> folder.
                </p>
              ) : exportFiles.length === 0 ? (
                <p className="mt-1 text-[13px] text-muted">No export files yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line-soft">
                  {exportFiles.map((f) => (
                    <li key={f.name} className="flex items-center justify-between gap-3 py-2">
                      <a
                        href={`/api/exports/${encodeURIComponent(f.name)}`}
                        className="break-all font-medium text-accent hover:underline"
                      >
                        {f.name}
                      </a>
                      <span className="whitespace-nowrap text-[13px] text-muted">
                        {formatBytes(f.sizeBytes)}, {formatDate(f.modifiedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {rejects.error ? (
              <UnavailableBanner label="ce_keyword_rejects" error={rejects.error} />
            ) : rejects.rows.length === 0 ? (
              <EmptyState message="No keywords were rejected in the latest run." />
            ) : (
              <div>
                <TableScroll label="Rejected keywords">
                  <Table className="[&_tbody_td]:align-top [&_tbody_th]:align-top">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Keyword</TableHead>
                        <TableHead>Why it was rejected</TableHead>
                        <TableHead numeric>Relevance score</TableHead>
                        <TableHead>Signal it came from</TableHead>
                      </TableRow>
                    </TableHeader>
                    {groupByCampaign(pagedRejects.items).map(([campaign, rows]) => {
                      const keys = stableKeys(rows, (r) => `${r.run_id}|${r.keyword}`);
                      return (
                        <TableBody key={campaign}>
                          <CampaignGroupRow
                            colSpan={4}
                            campaign={campaign}
                            segment={rows[0].segment}
                            spend={campaignSpend.get(campaign)}
                            spendKnown={spendKnown}
                            count={rows.length}
                            noun="keyword"
                            linked={false}
                          />
                          {rows.map((r, i) => (
                            <TableRow key={keys[i]}>
                              <TableCell rowHeader className="min-w-48 font-medium text-foreground">
                                {r.keyword}
                              </TableCell>
                              <TableCell className="min-w-56 max-w-md">{r.reject_reason ?? "—"}</TableCell>
                              <TableCell numeric>
                                {r.relevance_score !== null ? r.relevance_score.toFixed(2) : "—"}
                              </TableCell>
                              <TableCell className="min-w-56 max-w-md text-muted">
                                {r.source_signal ?? "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      );
                    })}
                  </Table>
                </TableScroll>
                <Pagination
                  page={pagedRejects.page}
                  totalPages={pagedRejects.totalPages}
                  total={rejects.rows.length}
                  params={{ tab }}
                />
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
