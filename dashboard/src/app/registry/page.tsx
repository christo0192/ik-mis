import type { Metadata } from "next";
import Link from "next/link";
import { TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  EmptyState,
  KpiCard,
  KpiStrip,
  PageHeader,
  chipClass,
} from "@/components/ui/misc";
import { Pagination, pageSlice } from "@/components/ui/pagination";
import { StatusLabel } from "@/components/ui/status";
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
import { getCampaignRegistry, getUnregisteredCampaigns } from "@/lib/ce-queries";
import { formatCount, formatDate, humanize } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Campaigns" };

export default async function RegistryPage({
  searchParams,
}: {
  searchParams: Promise<{
    needsAttention?: string;
    program?: string;
    unregistered?: string;
    page?: string;
  }>;
}) {
  const sp = await searchParams;
  const needsAttentionOnly = sp.needsAttention === "1";
  const program = sp.program;
  const showUnregistered = sp.unregistered === "1";

  const [registry, unregistered] = await Promise.all([
    getCampaignRegistry({ needsAttentionOnly, program }),
    getUnregisteredCampaigns(),
  ]);

  // Program breakdown, computed from the snapshot before the program filter is
  // applied. Cheap: the registry is a few hundred rows.
  const allForBreakdown = program ? await getCampaignRegistry({ needsAttentionOnly }) : registry;
  const programCounts = new Map<string, number>();
  for (const row of allForBreakdown.rows) {
    const key = row.program?.trim() || "(none)";
    programCounts.set(key, (programCounts.get(key) ?? 0) + 1);
  }
  const programEntries = [...programCounts.entries()].sort((a, b) => b[1] - a[1]);

  const needsAttentionCount = allForBreakdown.rows.filter((r) => r.needs_attention).length;
  // A failed read gives zero rows; the figures must then read as unknown, not as zero.
  const registryKnown = !registry.error && !allForBreakdown.error;

  function hrefWith(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    const merged = {
      needsAttention: needsAttentionOnly ? "1" : undefined,
      program,
      unregistered: showUnregistered ? "1" : undefined,
      ...overrides,
    };
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    return qs ? `/registry?${qs}` : "/registry";
  }

  const paged = pageSlice(registry.rows, Number(sp.page) || 1);

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="The registry that ties every campaign to a program, segment and funnel stage. Generated content can only target a campaign that is listed here."
      />

      <div className="space-y-5">
        {unregistered.error ? (
          <UnavailableBanner label="unregistered campaigns check" error={unregistered.error} />
        ) : unregistered.rows.length > 0 ? (
          <div className="flex gap-3 rounded-xl border border-border bg-surface p-4">
            <TriangleAlert
              aria-hidden="true"
              strokeWidth={1.5}
              className="mt-0.5 h-[18px] w-[18px] shrink-0 text-warning-mark"
            />
            <div className="min-w-0">
              <p className="font-medium text-foreground">
                {unregistered.rows.length} {unregistered.rows.length === 1 ? "campaign is" : "campaigns are"}{" "}
                missing from the registry
              </p>
              <p className="mt-0.5 max-w-[72ch] text-[13px] text-muted">
                They appear in the latest generated content but have no registry row, so their
                results are counted under &quot;Other&quot; until they are registered.
              </p>
              <Link
                href={hrefWith({ unregistered: showUnregistered ? undefined : "1", page: undefined })}
                className="mt-2 inline-block text-[13px] font-medium text-accent hover:underline"
              >
                {showUnregistered ? "Back to the registry" : "Show these campaigns"}
              </Link>
            </div>
          </div>
        ) : null}

        {showUnregistered ? (
          unregistered.error ? null : unregistered.rows.length === 0 ? (
            <EmptyState message="Every campaign in the latest generated content is registered." />
          ) : (
            <TableScroll label="Campaigns missing from the registry">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Segment as recorded</TableHead>
                    <TableHead>Content</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unregistered.rows.map((u) => (
                    <TableRow key={`${u.campaign_name}|${u.segment ?? ""}`}>
                      <TableCell rowHeader className="font-medium text-foreground">{u.campaign_name}</TableCell>
                      <TableCell>{u.segment ?? "—"}</TableCell>
                      <TableCell>
                        <Link
                          href={`/generation/${encodeURIComponent(u.segment ?? "Unknown")}/${encodeURIComponent(u.campaign_name)}`}
                          className="whitespace-nowrap font-medium text-accent hover:underline"
                        >
                          View content
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
          )
        ) : (
          <>
            <KpiStrip>
              <KpiCard
                label={needsAttentionOnly ? "Campaigns shown" : "Registered campaigns"}
                value={registryKnown ? formatCount(allForBreakdown.rows.length) : "—"}
              />
              <KpiCard
                label="Need attention"
                value={registryKnown ? formatCount(needsAttentionCount) : "—"}
                accent={registryKnown && needsAttentionCount > 0 ? "warning" : "default"}
                hint="Program is Other, or the segment could not be read"
              />
              <KpiCard
                label="Missing from the registry"
                value={unregistered.error ? "—" : formatCount(unregistered.rows.length)}
                accent={!unregistered.error && unregistered.rows.length > 0 ? "danger" : "default"}
              />
              <KpiCard
                label="Programs"
                value={registryKnown ? formatCount(programEntries.length) : "—"}
              />
            </KpiStrip>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter campaigns">
              <Link
                href={hrefWith({ needsAttention: needsAttentionOnly ? undefined : "1", page: undefined })}
                aria-current={needsAttentionOnly ? "true" : undefined}
                className={chipClass(needsAttentionOnly)}
              >
                Needs attention
              </Link>
              <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
              {programEntries.map(([p, count]) =>
                // Rows with no program cannot be filtered by name, so this one is a count, not a link.
                p === "(none)" ? (
                  <span key={p} className="inline-flex h-7 items-center gap-1.5 px-1 text-[13px] text-muted">
                    No program
                    <span className="sr-only">, </span>
                    {count}
                  </span>
                ) : (
                <Link
                  key={p}
                  href={hrefWith({ program: program === p ? undefined : p, page: undefined })}
                  aria-current={program === p ? "true" : undefined}
                  className={chipClass(program === p)}
                >
                  {p}
                  <span className={program === p ? "opacity-70" : "text-muted"}>
                    <span className="sr-only">, </span>
                    {count}
                  </span>
                </Link>
                ),
              )}
            </div>

            {registry.error || allForBreakdown.error ? (
              <UnavailableBanner
                label="ce_campaign_registry"
                error={registry.error ?? allForBreakdown.error ?? ""}
              />
            ) : registry.rows.length === 0 ? (
              <EmptyState message="No campaigns match this filter." />
            ) : (
              <div>
                <TableScroll label="Registered campaigns">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Campaign</TableHead>
                        <TableHead>Platform</TableHead>
                        <TableHead>Program</TableHead>
                        <TableHead>Segment</TableHead>
                        <TableHead>Funnel stage</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Snapshot</TableHead>
                        <TableHead>Content</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paged.items.map((r) => (
                        <TableRow key={r.campaign_name}>
                          <TableCell className="min-w-64 max-w-96">
                            <span className="break-words font-medium text-foreground">
                              {r.campaign_name}
                            </span>
                            {r.needs_attention ? (
                              <StatusLabel tone="warn" className="mt-0.5 flex">
                                Needs attention
                              </StatusLabel>
                            ) : null}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{r.platform ?? "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{r.program ?? "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{r.segment ?? "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{r.funnel_stage ?? "—"}</TableCell>
                          <TableCell>
                            <Badge variant={r.status === "active" ? "success" : "default"}>
                              {r.status ? humanize(r.status) : "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted">
                            {formatDate(r.snapshot_date)}
                          </TableCell>
                          <TableCell>
                            <Link
                              href={`/generation/${encodeURIComponent(r.segment ?? "Unknown")}/${encodeURIComponent(r.campaign_name)}`}
                              className="whitespace-nowrap font-medium text-accent hover:underline"
                            >
                              View content
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableScroll>
                <Pagination
                  page={paged.page}
                  totalPages={paged.totalPages}
                  total={registry.rows.length}
                  params={{
                    needsAttention: needsAttentionOnly ? "1" : undefined,
                    program,
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
