import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { EmptyState, PageHeader } from "@/components/ui/misc";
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
import { getCampaignsInSegment } from "@/lib/ce-queries";
import { formatCount } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ segment: string }>;
}): Promise<Metadata> {
  const { segment } = await params;
  return { title: `${decodeURIComponent(segment)} campaigns` };
}

export default async function SegmentPage({
  params,
}: {
  params: Promise<{ segment: string }>;
}) {
  const { segment: rawSegment } = await params;
  const segment = decodeURIComponent(rawSegment);

  const campaigns = await getCampaignsInSegment(segment);

  return (
    <>
      <Breadcrumbs items={[{ label: "Review queue", href: "/generation" }, { label: segment }]} />
      <PageHeader
        title={`${segment} campaigns`}
        description="Campaigns in this segment with keywords, ad copy or audience angles in the latest run."
      />

      {campaigns.error ? (
        <UnavailableBanner label="generated content tables" error={campaigns.error} />
      ) : campaigns.rows.length === 0 ? (
        <EmptyState message={`No campaigns with generated content in the ${segment} segment.`} />
      ) : (
        <TableScroll label="Campaigns in this segment">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Campaign</TableHead>
                <TableHead numeric>Items</TableHead>
                <TableHead numeric>Waiting for review</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.rows.map((c) => (
                <TableRow key={c.campaign_name}>
                  <TableCell>
                    <Link
                      href={`/generation/${encodeURIComponent(segment)}/${encodeURIComponent(c.campaign_name)}`}
                      className="break-words font-medium text-foreground hover:underline"
                    >
                      {c.campaign_name}
                    </Link>
                  </TableCell>
                  <TableCell numeric>{formatCount(c.asset_count)}</TableCell>
                  <TableCell
                    numeric
                    className={c.pending_count > 0 ? "font-medium text-foreground" : "text-muted"}
                  >
                    {formatCount(c.pending_count)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </>
  );
}
