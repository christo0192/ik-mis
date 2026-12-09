import type { Metadata } from "next";

import { BarChartCard } from "@/components/charts/bar-chart-card";
import { SplitChartCard } from "@/components/charts/split-chart-card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ExtLink, KpiCard, KpiStrip, SectionHeading } from "@/components/ui/misc";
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
import { formatCount, formatDate, formatSalaryRange } from "@/lib/format";
import {
  getJobs,
  getJobsByFamily,
  getJobsByRole,
  getJobsByTier,
  getJobStats,
  getTopSkills,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Job market" };

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const [jobs, stats, byRole, byFamily, byTier, topSkills] = await Promise.all([
    attempt(getJobs, []),
    attempt(getJobStats, null),
    attempt(getJobsByRole, []),
    attempt(getJobsByFamily, []),
    attempt(getJobsByTier, []),
    attempt(() => getTopSkills(15), []),
  ]);

  const chartError = firstError(byRole, byFamily, byTier, topSkills);
  const roleData = byRole.value.slice(0, 14).map((r) => ({
    label: r.normalized_role,
    value: r.count,
    secondary: r.emerging_count,
  }));
  const skillData = topSkills.value.map((s) => ({ label: s.key, value: s.count }));
  const familyData = byFamily.value.map((f) => ({ label: f.key, value: f.count }));
  const tierData = byTier.value.map((t) => ({ label: t.key, value: t.count }));
  const paged = pageSlice(jobs.value, Number(sp.page) || 1);

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading
          title="Job market demand"
          description="Job postings collected in the latest research run: which roles and skills employers are hiring for."
        />
        {stats.error || !stats.value ? (
          <UnavailableBanner label="job posting totals" error={stats.error ?? "No totals returned"} />
        ) : (
          <KpiStrip>
            <KpiCard label="Postings" value={formatCount(stats.value.total)} />
            <KpiCard label="Distinct roles" value={formatCount(stats.value.role_count)} />
            <KpiCard
              label="Emerging roles"
              value={
                stats.value.total > 0
                  ? `${Math.round((stats.value.emerging / stats.value.total) * 100)}%`
                  : "—"
              }
              hint={`${formatCount(stats.value.emerging)} of the postings`}
            />
            <KpiCard
              label="Within the tracking window"
              value={formatCount(stats.value.in_window)}
              hint="Postings recent enough to count"
            />
          </KpiStrip>
        )}
      </section>

      {chartError ? (
        <UnavailableBanner label="job posting breakdowns" error={chartError} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <BarChartCard
            title="Postings by role"
            description="The 14 roles with the most postings."
            data={roleData}
            valueName="postings"
            formatSecondary={(n) => `${formatCount(n)} emerging`}
            highlightLabel="Half or more are emerging"
          />
          <BarChartCard
            title="Skills asked for most"
            description="How many postings mention each skill, top 15."
            data={skillData}
            valueName="mentions"
          />
          <SplitChartCard
            title="Postings by role family"
            description="Share of all postings."
            data={familyData}
          />
          <SplitChartCard
            title="Postings by company tier"
            description="Share of all postings."
            data={tierData}
          />
        </div>
      )}

      <section>
        <SectionHeading title="Postings" description="Ranked by applicant interest." />
        {jobs.error ? (
          <UnavailableBanner label="job postings" error={jobs.error} />
        ) : jobs.value.length === 0 ? (
          <EmptyState message="The latest research run has no job postings." />
        ) : (
          <>
            <TableScroll label="Job postings">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Company</TableHead>
                    <TableHead>Tier</TableHead>
                    <TableHead>Seniority</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Salary</TableHead>
                    <TableHead>Posted</TableHead>
                    <TableHead>Source</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paged.items.map((j, i) => (
                    <TableRow key={`${j.title}-${j.company}-${i}`}>
                      <TableCell className="min-w-56 max-w-sm">
                        <span className="font-medium text-foreground">{j.title ?? "—"}</span>
                        {j.is_emerging ? (
                          <Badge variant="accent" className="ml-2 align-middle">
                            Emerging
                          </Badge>
                        ) : null}
                        {j.normalized_role ? (
                          <span className="mt-0.5 block text-[13px] text-muted">{j.normalized_role}</span>
                        ) : null}
                      </TableCell>
                      <TableCell>{j.company ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{j.company_tier ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{j.seniority_level ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">{j.employment_type ?? "—"}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatSalaryRange(j.salary_min_inr, j.salary_max_inr)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDate(j.posted_date)}</TableCell>
                      <TableCell>
                        <ExtLink href={j.reference_url} label="View" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
            <Pagination page={paged.page} totalPages={paged.totalPages} total={jobs.value.length} />
          </>
        )}
      </section>
    </div>
  );
}
