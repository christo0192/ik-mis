import type { Metadata } from "next";

import { SplitChartCard } from "@/components/charts/split-chart-card";
import { Badge, urgencyVariant } from "@/components/ui/badge";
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
import { formatDate, humanize } from "@/lib/format";
import { getBlog, getBlogByCurriculumMatch, getBlogByUrgency } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Blog signals" };

/** Curriculum match -> badge variant. */
function matchVariant(m: string | null) {
  const v = (m ?? "").toLowerCase();
  if (v.includes("yes") || v.includes("full") || v.includes("strong")) return "success" as const;
  if (v.includes("partial")) return "high" as const;
  // Whole words only, so "unknown" is not read as "no".
  if (/(no|not|none)/.test(v) || v.includes("gap")) return "critical" as const;
  return "outline" as const;
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const [blog, byUrgency, byMatch] = await Promise.all([
    attempt(getBlog, []),
    attempt(getBlogByUrgency, []),
    attempt(getBlogByCurriculumMatch, []),
  ]);

  const chartError = firstError(byUrgency, byMatch);
  const urgencyData = byUrgency.value.map((u) => ({ label: humanize(u.key), value: u.count }));
  const matchData = byMatch.value.map((m) => ({ label: m.key, value: m.count }));
  const paged = pageSlice(blog.value, Number(sp.page) || 1);

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading
          title="Blog signals"
          description="Industry publications from the latest research run, the skill each one points to, and how well the curriculum already covers it."
        />
        {chartError ? (
          <UnavailableBanner label="publication breakdowns" error={chartError} />
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <SplitChartCard
              title="Publications by urgency"
              description="Share of all publications."
              data={urgencyData}
            />
            <SplitChartCard
              title="Publications by curriculum match"
              description="Whether the curriculum already covers the topic."
              data={matchData}
            />
          </div>
        )}
      </section>

      <section>
        <SectionHeading title="Publications" description="Newest first." />
        {blog.error ? (
          <UnavailableBanner label="publications" error={blog.error} />
        ) : blog.value.length === 0 ? (
          <EmptyState message="The latest research run has no publications." />
        ) : (
          <>
            <TableScroll label="Publications">
              <Table className="[&_td]:align-top">
                <TableHeader>
                  <TableRow>
                    <TableHead>Publication</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Recommended skill</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>Urgency</TableHead>
                    <TableHead>Curriculum match</TableHead>
                    <TableHead>Published</TableHead>
                    <TableHead>Link</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.items.map((b, i) => (
                    <TableRow key={`${b.title}-${i}`}>
                      <TableCell className="whitespace-nowrap font-medium text-foreground">
                        {b.publication ?? "—"}
                      </TableCell>
                      <TableCell className="min-w-64 max-w-md">
                        {b.title ?? "—"}
                        {b.summary ? (
                          <span className="mt-0.5 line-clamp-2 text-[13px] text-muted">{b.summary}</span>
                        ) : null}
                      </TableCell>
                      <TableCell>{b.recommended_skill ?? "—"}</TableCell>
                      <TableCell>{b.audience ?? "—"}</TableCell>
                      <TableCell>
                        {b.urgency ? (
                          <Badge variant={urgencyVariant(b.urgency)}>{humanize(b.urgency)}</Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        {b.curriculum_match ? (
                          <Badge variant={matchVariant(b.curriculum_match)}>{b.curriculum_match}</Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(b.published_date)}</TableCell>
                      <TableCell>
                        <ExtLink href={b.reference_url} label="Read" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
            <Pagination page={paged.page} totalPages={paged.totalPages} total={blog.value.length} />
          </>
        )}
      </section>
    </div>
  );
}
