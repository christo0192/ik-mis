import { Badge, urgencyVariant } from "@/components/ui/badge";
import { EmptyState, KpiCard, KpiStrip, SectionHeading } from "@/components/ui/misc";
import { UnavailableBanner } from "@/components/ui/unavailable-banner";
import { attempt } from "@/lib/attempt";
import { formatCount, formatDate, humanize } from "@/lib/format";
import { getExecPriorities, getOverviewStats } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function PrioritiesPage() {
  const [stats, priorities] = await Promise.all([
    attempt(getOverviewStats, []),
    attempt(getExecPriorities, []),
  ]);

  return (
    <div className="space-y-8">
      <section>
        <SectionHeading
          title="Priorities"
          description="Ranked recommendations from the latest research run, most important first."
        />
        {priorities.error ? (
          <UnavailableBanner label="the research summary" error={priorities.error} />
        ) : priorities.value.length === 0 ? (
          <EmptyState message="The latest research run has no ranked priorities." />
        ) : (
          <ol className="divide-y divide-line-soft rounded-xl border border-border bg-surface">
            {priorities.value.map((p, i) => (
              <li key={p.rank ?? i} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 px-6 py-5">
                <span
                  aria-hidden="true"
                  className="text-[22px] font-medium leading-7 text-muted"
                >
                  {p.rank ?? i + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold leading-5 text-foreground">
                    <span className="sr-only">Priority {p.rank ?? i + 1}: </span>
                    {p.direction ?? "Untitled priority"}
                  </h3>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                    {p.urgency ? (
                      <Badge variant={urgencyVariant(p.urgency)}>{humanize(p.urgency)} urgency</Badge>
                    ) : null}
                    {p.sections.length > 0 ? <span>{p.sections.join(", ")}</span> : null}
                    {p.effort_estimate ? <span>Effort: {p.effort_estimate}</span> : null}
                    {p.revenue_impact ? <span>Impact: {p.revenue_impact}</span> : null}
                  </p>
                  {p.actionable_insight ? (
                    <p className="mt-3 max-w-[80ch] text-secondary">{p.actionable_insight}</p>
                  ) : null}
                  {p.gap_vs_competitors || p.supporting_data ? (
                    <dl className="mt-4 grid max-w-[96ch] gap-x-8 gap-y-3 md:grid-cols-2">
                      {p.gap_vs_competitors ? (
                        <div>
                          <dt className="text-xs leading-4 text-muted">Gap against competitors</dt>
                          <dd className="mt-1 text-[13px] text-secondary">{p.gap_vs_competitors}</dd>
                        </div>
                      ) : null}
                      {p.supporting_data ? (
                        <div>
                          <dt className="text-xs leading-4 text-muted">Supporting data</dt>
                          <dd className="mt-1 text-[13px] text-secondary">{p.supporting_data}</dd>
                        </div>
                      ) : null}
                    </dl>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <SectionHeading
          title="What the research run collected"
          description="Rows in each research table and the date of its latest run."
        />
        {stats.error ? (
          <UnavailableBanner label="the research tables" error={stats.error} />
        ) : stats.value.length === 0 ? (
          <EmptyState message="No research tables reported any rows." />
        ) : (
          <KpiStrip columns={5}>
            {stats.value.map((s) => (
              <KpiCard
                key={s.table_id}
                label={s.label}
                value={formatCount(s.row_count)}
                hint={s.latest_run_date ? `Run on ${formatDate(s.latest_run_date)}` : "No run date"}
              />
            ))}
          </KpiStrip>
        )}
      </section>
    </div>
  );
}
