import type { Metadata } from "next";

import { Field } from "@/components/review/parts";
import { ChipList, EmptyState, ExtLink, SectionHeading } from "@/components/ui/misc";
import { StatusIcon } from "@/components/ui/status";
import { UnavailableBanner } from "@/components/ui/unavailable-banner";
import { attempt } from "@/lib/attempt";
import { formatINR } from "@/lib/format";
import { getCompetitors } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Competitors" };

/** Advertising intensity on a 1 to 5 scale: five segments, the first `value` filled. */
function AdIntensity({ value }: { value: number | null }) {
  if (value === null) {
    return <span className="text-[13px] text-muted">Advertising intensity not rated</span>;
  }
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-secondary">
      Advertising intensity
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`h-2 w-4 rounded-sm ${n <= value ? "bg-accent" : "bg-sunken"}`} />
        ))}
      </span>
      <span className="font-medium text-foreground">{value} of 5</span>
    </span>
  );
}

function PointList({ tone, title, items }: { tone: "good" | "bad"; title: string; items: string[] }) {
  return (
    <div>
      <h4 className="flex items-center gap-1.5 text-[13px] font-medium text-foreground">
        <StatusIcon tone={tone} className="h-4 w-4" />
        {title}
      </h4>
      {items.length === 0 ? (
        <p className="mt-2 text-[13px] text-muted">None recorded</p>
      ) : (
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-secondary marker:text-muted">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default async function CompetitorPage() {
  const competitors = await attempt(getCompetitors, []);

  return (
    <section>
      <SectionHeading
        title="Competitors"
        description="Each competing program from the latest research run, with where Interview Kickstart is ahead and where it is behind."
      />

      {competitors.error ? (
        <UnavailableBanner label="competitor research" error={competitors.error} />
      ) : competitors.value.length === 0 ? (
        <EmptyState message="The latest research run has no competitor research." />
      ) : (
        <div className="space-y-5">
          {competitors.value.map((c, i) => (
            <article
              key={`${c.competitor}-${i}`}
              className="rounded-xl border border-border bg-surface"
            >
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line-soft px-6 py-4">
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold leading-5 text-foreground">
                    {c.competitor ?? "Unnamed competitor"}
                  </h3>
                  {c.program ? <p className="mt-0.5 text-[13px] text-muted">{c.program}</p> : null}
                </div>
                <AdIntensity value={c.ad_intensity} />
              </header>

              <div className="space-y-5 px-6 py-5">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
                  <Field label="Price">
                    {c.price_inr !== null ? formatINR(c.price_inr) : "Not disclosed"}
                  </Field>
                  <Field label="Duration">
                    {c.duration_months !== null
                      ? `${c.duration_months} ${c.duration_months === 1 ? "month" : "months"}`
                      : "—"}
                  </Field>
                  <Field label="Mentor quality">{c.mentor_quality ?? "—"}</Field>
                  <Field label="Certifications">{c.certifications ?? "—"}</Field>
                  {c.curriculum_overview ? (
                    <Field label="Curriculum" className="col-span-2 sm:col-span-4">
                      <span className="block max-w-[96ch] text-secondary">{c.curriculum_overview}</span>
                    </Field>
                  ) : null}
                  {c.hands_on_projects ? (
                    <Field label="Hands-on projects" className="col-span-2 sm:col-span-4">
                      <span className="block max-w-[96ch] text-secondary">{c.hands_on_projects}</span>
                    </Field>
                  ) : null}
                  <Field label="Tools taught" className="col-span-2 sm:col-span-4">
                    <ChipList items={c.key_tools} emptyText="Not specified" />
                  </Field>
                  {c.curriculum_gaps_vs_ik.length > 0 ? (
                    <Field label="Missing from their curriculum" className="col-span-2 sm:col-span-4">
                      <ChipList items={c.curriculum_gaps_vs_ik} />
                    </Field>
                  ) : null}
                </dl>

                <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-line-soft pt-5 md:grid-cols-2">
                  <PointList tone="good" title="Where Interview Kickstart is ahead" items={c.ik_advantages} />
                  <PointList tone="bad" title="Where Interview Kickstart is behind" items={c.ik_gaps} />
                </div>

                {c.reference_url ? <ExtLink href={c.reference_url} label="Source" /> : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
