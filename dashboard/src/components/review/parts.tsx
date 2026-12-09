import Link from "next/link";
import * as React from "react";

import { formatCount, formatRupees, humanize } from "@/lib/format";
import { segmentColor } from "@/lib/overview";

/** Rows of the current page, grouped by campaign in the order the campaigns first appear. */
export function groupByCampaign<T extends { campaign_name: string }>(rows: readonly T[]): Array<[string, T[]]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const list = groups.get(row.campaign_name);
    if (list) list.push(row);
    else groups.set(row.campaign_name, [row]);
  }
  return [...groups.entries()];
}

/**
 * Puts every row of a campaign next to each other, campaigns in the order they
 * first appear. The spend sort leaves campaigns without a spend row interleaved
 * (they all tie), and a campaign split across pages would repeat its heading.
 */
export function contiguousByCampaign<T extends { campaign_name: string }>(rows: readonly T[]): T[] {
  return groupByCampaign(rows).flatMap(([, group]) => group);
}

/**
 * React keys from each row's own identity, so a row keeps its key (and its open
 * detail, and any save error) when a neighbour leaves the list. A repeated
 * identity gets a numbered suffix instead of colliding.
 */
export function stableKeys<T>(rows: readonly T[], identity: (row: T) => string): string[] {
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const id = identity(row);
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    return n === 0 ? id : `${id}#${n}`;
  });
}

/**
 * Heading row for one campaign inside a review table: the campaign, where it
 * runs, what it spent in the last 30 days (the order the queue is sorted by)
 * and how many of its items are on this page.
 */
export function CampaignGroupRow({
  colSpan,
  campaign,
  segment,
  platform,
  spend,
  spendKnown = true,
  count,
  noun,
  linked = true,
}: {
  colSpan: number;
  campaign: string;
  segment: string | null;
  platform?: string | null;
  /** Trailing 30-day spend, undefined when the campaign has no spend row. */
  spend: number | undefined;
  /** False when the spend table returned nothing at all, so a missing figure is not a zero. */
  spendKnown?: boolean;
  count: number;
  /** Singular noun for the items, e.g. "keyword". */
  noun: string;
  linked?: boolean;
}) {
  return (
    <tr>
      <th
        scope="rowgroup"
        colSpan={colSpan}
        className="border-b border-border bg-raised px-6 py-3 text-left font-normal"
      >
        <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="min-w-0 break-words font-semibold text-foreground">
            {linked ? (
              <Link
                href={`/generation/${encodeURIComponent(segment ?? "Unknown")}/${encodeURIComponent(campaign)}`}
                className="underline decoration-[var(--chart-axis)] underline-offset-4 transition-colors duration-150 hover:decoration-foreground"
              >
                {campaign}
              </Link>
            ) : (
              campaign
            )}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[13px] text-secondary">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: segmentColor(segment) }}
            />
            {segment ?? "No segment"}
            {platform && platform.toLowerCase() !== (segment ?? "").toLowerCase()
              ? `, ${humanize(platform)}`
              : ""}
          </span>
          <span className="text-[13px] text-muted">
            {spend !== undefined
              ? `${formatRupees(spend)} spent in the last 30 days`
              : spendKnown
                ? "No spend recorded in the last 30 days"
                : "Spend not available"}
          </span>
          <span className="ml-auto text-[13px] text-muted">
            {formatCount(count)} {count === 1 ? noun : `${noun}s`} on this page
          </span>
        </span>
      </th>
    </tr>
  );
}

/** A labelled value inside an expanded row. */
export function DetailItem({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs leading-4 text-muted">{label}</dt>
      <dd className="mt-1 text-[13px] text-secondary">{children}</dd>
    </div>
  );
}

/** Long generated text (an InMail body) shown in full, with its line breaks kept. */
export function BodyText({ children }: { children: React.ReactNode }) {
  return (
    <pre className="scroll-thin max-h-72 overflow-auto whitespace-pre-wrap rounded-lg border border-line-soft bg-surface p-3 font-sans text-[13px] leading-5 text-secondary">
      {children}
    </pre>
  );
}

/** A label and its value in a facts grid (registry fields, asset fields). */
export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs leading-4 text-muted">{label}</dt>
      <dd className="mt-1 break-words text-foreground">{children}</dd>
    </div>
  );
}
