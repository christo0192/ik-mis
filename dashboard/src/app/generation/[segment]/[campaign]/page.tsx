import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Field } from "@/components/review/parts";
import { EmptyState, PageHeader, SectionHeading } from "@/components/ui/misc";
import { StatusLabel } from "@/components/ui/status";
import { UnavailableBanner } from "@/components/ui/unavailable-banner";
import { Badge, sourceLabel, sourceVariant, statusVariant, verdictVariant } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScroll,
} from "@/components/ui/table";
import { ApproveRejectButtons } from "@/components/approve-reject-buttons";
import {
  getAdCopyDrafts,
  getAudienceAngles,
  getCampaignRegistryRow,
  getKeywordCandidates,
} from "@/lib/ce-queries";
import { formatCount, formatDate, humanize } from "@/lib/format";

export const dynamic = "force-dynamic";

function StatusBadge({ status }: { status: string | null }) {
  return <Badge variant={statusVariant(status)}>{status ? humanize(status) : "No status"}</Badge>;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ campaign: string }>;
}): Promise<Metadata> {
  const { campaign } = await params;
  return { title: decodeURIComponent(campaign) };
}

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ segment: string; campaign: string }>;
}) {
  const { segment: rawSegment, campaign: rawCampaign } = await params;
  const segment = decodeURIComponent(rawSegment);
  const campaignName = decodeURIComponent(rawCampaign);

  const [registry, keywords, drafts, angles] = await Promise.all([
    getCampaignRegistryRow(campaignName),
    getKeywordCandidates({ campaignName }),
    getAdCopyDrafts({ campaignName }),
    getAudienceAngles({ campaignName }),
  ]);

  const registryRow = registry.rows[0] ?? null;

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Review queue", href: "/generation" },
          { label: segment, href: `/generation/${encodeURIComponent(segment)}` },
          { label: campaignName },
        ]}
      />
      <PageHeader
        title={campaignName}
        description="The registry entry for this campaign and everything generated for it in the latest run."
        className="[&_h1]:break-words"
      />

      <div className="space-y-8">
      {registry.error ? (
        <UnavailableBanner label="ce_campaign_registry" error={registry.error} />
      ) : registryRow ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[15px] font-semibold leading-5 text-foreground">Registry entry</h2>
            {registryRow.needs_attention ? (
              <StatusLabel tone="warn">Needs attention</StatusLabel>
            ) : (
              <StatusLabel tone="good">Registered</StatusLabel>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Field label="Platform">{registryRow.platform ?? "—"}</Field>
            <Field label="Program">{registryRow.program ?? "—"}</Field>
            <Field label="Segment">{registryRow.segment ?? "—"}</Field>
            <Field label="Geography">{registryRow.geo ?? "—"}</Field>
            <Field label="Funnel stage">{registryRow.funnel_stage ?? "—"}</Field>
            <Field label="Platform campaign ID">{registryRow.platform_campaign_id ?? "—"}</Field>
            <Field label="Status">{registryRow.status ? humanize(registryRow.status) : "—"}</Field>
            <Field label="Snapshot date">{formatDate(registryRow.snapshot_date)}</Field>
          </dl>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface px-6 py-5">
          <StatusLabel tone="bad" className="text-sm font-medium">
            Not in the campaign registry
          </StatusLabel>
          <p className="mt-1 max-w-[72ch] text-[13px] text-muted">
            This campaign has generated content but no registry row, so its cost per quality lead
            and attribution cannot be trusted at campaign level until it is registered.
          </p>
        </div>
      )}

      <section>
        <SectionHeading title="Keywords" />
        {keywords.error ? (
          <UnavailableBanner label="ce_keyword_candidates" error={keywords.error} />
        ) : keywords.rows.length === 0 ? (
          <EmptyState message="No keyword candidates for this campaign." />
        ) : (
          <TableScroll label="Keywords">
            <Table className="[&_td]:align-top">
              <TableHeader>
                <TableRow>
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
                  <TableHead>Signal it came from</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Review</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {keywords.rows.map((k, i) => (
                  <TableRow key={`${k.keyword}-${i}`}>
                    <TableCell rowHeader className="min-w-48 font-medium text-foreground">
                      {k.keyword}
                      {k.match_type ? (
                        <span className="block text-[13px] font-normal text-muted">
                          {humanize(k.match_type)} match
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Badge variant={sourceVariant(k.keyword_source)}>
                        {sourceLabel(k.keyword_source)}
                      </Badge>
                    </TableCell>
                    <TableCell numeric>{formatCount(k.avg_monthly_searches)}</TableCell>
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
                        <span className="ml-2 text-[13px] text-muted">{k.relevance_score.toFixed(2)}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="min-w-56 max-w-sm text-[13px] text-muted">
                      {k.source_signal ?? "—"}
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
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </section>

      <section>
        <SectionHeading title="Ad copy" />
        {drafts.error ? (
          <UnavailableBanner label="ce_ad_copy_drafts" error={drafts.error} />
        ) : drafts.rows.length === 0 ? (
          <EmptyState message="No ad copy drafts for this campaign." />
        ) : (
          <TableScroll label="Ad copy drafts">
            <Table className="[&_td]:align-top">
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Headline or subject</TableHead>
                  <TableHead>Description and call to action</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Review</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {drafts.rows.map((d, i) => (
                  <TableRow key={`${d.asset_id}-${i}`}>
                    <TableCell>
                      <Link
                        href={`/generation/${encodeURIComponent(segment)}/${encodeURIComponent(campaignName)}/${encodeURIComponent(d.asset_id)}`}
                        className="break-all font-mono text-xs text-accent hover:underline"
                      >
                        {d.asset_id}
                      </Link>
                    </TableCell>
                    <TableCell rowHeader className="min-w-56 max-w-md font-medium text-foreground">
                      {d.linkedin_format ? (
                        <>
                          <Badge className="mr-2 align-middle">
                            {d.linkedin_format === "conversation" ? "Conversation ad" : "InMail"}
                          </Badge>
                          {d.subject ?? (
                            <span className="font-normal text-muted">Open the asset to read the flow</span>
                          )}
                        </>
                      ) : (
                        (d.headline ?? "—")
                      )}
                    </TableCell>
                    <TableCell className="min-w-56 max-w-sm">
                      {d.description ?? "—"}
                      {d.cta ? (
                        <span className="mt-1 block text-[13px] text-muted">Call to action: {d.cta}</span>
                      ) : null}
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
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </section>

      <section>
        <SectionHeading title="Audience angles" />
        {angles.error ? (
          <UnavailableBanner label="ce_audience_angles" error={angles.error} />
        ) : angles.rows.length === 0 ? (
          <EmptyState message="No audience angles for this campaign." />
        ) : (
          <TableScroll label="Audience angles">
            <Table className="[&_td]:align-top">
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Angle</TableHead>
                  <TableHead>Persona</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Review</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {angles.rows.map((a, i) => (
                  <TableRow key={`${a.asset_id}-${i}`}>
                    <TableCell>
                      <Link
                        href={`/generation/${encodeURIComponent(segment)}/${encodeURIComponent(campaignName)}/${encodeURIComponent(a.asset_id)}`}
                        className="break-all font-mono text-xs text-accent hover:underline"
                      >
                        {a.asset_id}
                      </Link>
                    </TableCell>
                    <TableCell className="min-w-64 max-w-md">
                      <span className="font-medium text-foreground">{a.angle_name}</span>
                      {a.angle_description ? (
                        <span className="mt-0.5 block text-[13px] text-muted">{a.angle_description}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="min-w-40 max-w-xs">{a.persona ?? "—"}</TableCell>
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
