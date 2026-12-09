/**
 * Pure calculations behind the Overview page: per-segment totals, the
 * last-7-days-against-prior-7 comparisons, plain-language signal sentences and
 * the headline. No data access and no server-only import, so `npm test` runs
 * overview.test.ts straight through Node's type stripping (same arrangement as
 * health.ts). The only import is the client-safe formatter module, by explicit
 * `.ts` path because Node's resolver needs it.
 *
 * Inputs are structural subsets of the rows the data layer already returns
 * (PmisSegmentDay, LeadQualityScoreRow, PmisAnomalyRow), so pages pass those
 * rows in unchanged.
 */
import { formatChange, formatCount, formatRupees } from "./format.ts";

// ---------------------------------------------------------------------------
// Segment identity
// ---------------------------------------------------------------------------

/** Fixed order: a segment keeps its colour slot whatever else is on screen. */
export const SEGMENT_KEYS = ["linkedin", "nb", "discovery", "youtube", "brand", "meta"] as const;
export type SegmentKey = (typeof SEGMENT_KEYS)[number] | "other";

/** Maps a stored segment name to its colour slot. Anything unrecognised is "other" (neutral grey), never a borrowed hue. */
export function segmentKey(name: string | null | undefined): SegmentKey {
  const n = (name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (n === "") return "other";
  if (n.includes("linkedin")) return "linkedin";
  if (n === "nb" || n.includes("nonbrand")) return "nb";
  if (n.includes("discovery")) return "discovery";
  if (n.includes("youtube")) return "youtube";
  if (n === "meta" || n.includes("facebook")) return "meta";
  if (n === "brand") return "brand";
  return "other";
}

/** CSS colour for a segment, as a token so it follows the light or dark theme. */
export function segmentColor(name: string | null | undefined): string {
  return `var(--seg-${segmentKey(name)})`;
}

/** Sort key that puts known segments in their fixed order and unknown ones after, alphabetically. */
export function compareSegments(a: string, b: string): number {
  const ia = SEGMENT_KEYS.indexOf(segmentKey(a) as (typeof SEGMENT_KEYS)[number]);
  const ib = SEGMENT_KEYS.indexOf(segmentKey(b) as (typeof SEGMENT_KEYS)[number]);
  const ra = ia === -1 ? SEGMENT_KEYS.length : ia;
  const rb = ib === -1 ? SEGMENT_KEYS.length : ib;
  return ra !== rb ? ra - rb : a.localeCompare(b);
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export interface TrendRow {
  date: string;
  segment: string;
  spend: number | null;
  iql: number | null;
}

export interface QualityRow {
  segment: string | null;
  leads: number | null;
  quality_leads: number | null;
  spend_inr: number | null;
  period_start?: string | null;
  period_end?: string | null;
}

export interface SignalRow {
  entity: string | null;
  metric: string | null;
  yesterday: number | null;
  baseline_mean: number | null;
  pct_change: number | null;
  direction: string | null;
  severity: string | null;
}

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

const WINDOW_DAYS = 7;

/** Percentage change from `before` to `now`; null when there is no base to compare against. */
export function percentChange(now: number, before: number): number | null {
  if (!Number.isFinite(now) || !Number.isFinite(before) || before <= 0) return null;
  return ((now - before) / before) * 100;
}

export interface WindowComparison {
  /** Sum of the most recent 7 days. */
  last: number;
  /** Sum of the 7 days before those. */
  prior: number;
  /** Percentage change, or null with fewer than 14 days of data or an empty prior window. */
  change: number | null;
}

/** Last 7 values against the 7 before them. */
export function compareWindows(values: readonly number[]): WindowComparison {
  const sum = (xs: readonly number[]) => xs.reduce((total, x) => total + x, 0);
  const last = sum(values.slice(-WINDOW_DAYS));
  if (values.length < WINDOW_DAYS * 2) return { last, prior: 0, change: null };
  const prior = sum(values.slice(-WINDOW_DAYS * 2, -WINDOW_DAYS));
  return { last, prior, change: percentChange(last, prior) };
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

export interface SegmentSummary {
  segment: string;
  /** Scored-period spend when the segment has lead quality rows, otherwise the sum of its daily spend. */
  spend: number;
  /** True when the segment has lead quality rows, so its spend covers the scored period. */
  scored: boolean;
  /**
   * Share of total spend, 0 to 1. Null for a segment without lead quality rows
   * while others have them: its spend covers a different period, so it is kept
   * out of the total instead of being mixed into it.
   */
  share: number | null;
  leads: number | null;
  qualityLeads: number | null;
  /** Quality leads over leads, 0 to 1. */
  qualityRate: number | null;
  /** Spend per quality lead; null when there are no quality leads (never a made-up zero). */
  cpql: number | null;
  /** Daily spend, aligned to Overview.dates. */
  series: number[];
  spend7: WindowComparison;
}

export interface Overview {
  /** Every date in the trend, ascending. */
  dates: string[];
  dailySpend: number[];
  dailyLeads: number[];
  /** Ranked by spend, highest first. */
  segments: SegmentSummary[];
  totals: {
    spend: number;
    leads: number | null;
    qualityLeads: number | null;
    qualityRate: number | null;
    cpql: number | null;
  };
  spend7: WindowComparison;
  leads7: WindowComparison;
  /** Cost per lead over the last 7 days against the prior 7, as a percentage change. */
  costPerLead7: { last: number | null; prior: number | null; change: number | null };
  /** Period the lead quality scores cover, when any were given. */
  scoredPeriod: { start: string | null; end: string | null } | null;
}

function joinKey(name: string | null | undefined): string {
  return (name ?? "Unknown").trim().toLowerCase();
}

export function buildOverview(trend: readonly TrendRow[], quality: readonly QualityRow[]): Overview {
  const dates = [...new Set(trend.map((r) => r.date).filter(Boolean))].sort();
  const dateIndex = new Map(dates.map((d, i) => [d, i]));
  const zeros = () => new Array<number>(dates.length).fill(0);

  const labels = new Map<string, string>();
  const spendSeries = new Map<string, number[]>();
  const leadSeries = new Map<string, number[]>();
  for (const r of trend) {
    const i = dateIndex.get(r.date);
    if (i === undefined) continue;
    const key = joinKey(r.segment);
    if (!labels.has(key)) labels.set(key, r.segment.trim() || "Unknown");
    if (!spendSeries.has(key)) {
      spendSeries.set(key, zeros());
      leadSeries.set(key, zeros());
    }
    spendSeries.get(key)![i] += r.spend ?? 0;
    leadSeries.get(key)![i] += r.iql ?? 0;
  }

  // Lead quality rows can be per campaign; roll them up to the segment.
  const scored = new Map<string, { leads: number; quality: number; spend: number }>();
  let periodStart: string | null = null;
  let periodEnd: string | null = null;
  for (const q of quality) {
    const key = joinKey(q.segment);
    if (!labels.has(key)) labels.set(key, (q.segment ?? "Unknown").trim() || "Unknown");
    const agg = scored.get(key) ?? { leads: 0, quality: 0, spend: 0 };
    agg.leads += q.leads ?? 0;
    agg.quality += q.quality_leads ?? 0;
    agg.spend += q.spend_inr ?? 0;
    scored.set(key, agg);
    if (q.period_start && (periodStart === null || q.period_start < periodStart)) periodStart = q.period_start;
    if (q.period_end && (periodEnd === null || q.period_end > periodEnd)) periodEnd = q.period_end;
  }

  const rows: SegmentSummary[] = [...labels.entries()].map(([key, segment]) => {
    const series = spendSeries.get(key) ?? zeros();
    const q = scored.get(key);
    const spend = q ? q.spend : series.reduce((total, x) => total + x, 0);
    return {
      segment,
      spend,
      scored: Boolean(q),
      share: 0,
      leads: q ? q.leads : null,
      qualityLeads: q ? q.quality : null,
      qualityRate: q && q.leads > 0 ? q.quality / q.leads : null,
      cpql: q && q.quality > 0 ? q.spend / q.quality : null,
      series,
      spend7: compareWindows(series),
    };
  });

  // One period per total: once any segment is scored, the total and the shares
  // cover the scored period only, which is also what cost per quality lead uses.
  const hasScores = scored.size > 0;
  const totalSpend = rows.reduce((total, r) => total + (hasScores && !r.scored ? 0 : r.spend), 0);
  for (const r of rows) {
    r.share = hasScores && !r.scored ? null : totalSpend > 0 ? r.spend / totalSpend : 0;
  }
  rows.sort((a, b) => b.spend - a.spend || a.segment.localeCompare(b.segment));

  const dailySpend = zeros();
  const dailyLeads = zeros();
  for (const series of spendSeries.values()) series.forEach((x, i) => (dailySpend[i] += x));
  for (const series of leadSeries.values()) series.forEach((x, i) => (dailyLeads[i] += x));

  const totalLeads = hasScores ? [...scored.values()].reduce((t, q) => t + q.leads, 0) : null;
  const totalQuality = hasScores ? [...scored.values()].reduce((t, q) => t + q.quality, 0) : null;
  const scoredSpend = [...scored.values()].reduce((t, q) => t + q.spend, 0);

  const spend7 = compareWindows(dailySpend);
  const leads7 = compareWindows(dailyLeads);
  const cplLast = leads7.last > 0 ? spend7.last / leads7.last : null;
  const cplPrior = leads7.prior > 0 ? spend7.prior / leads7.prior : null;

  return {
    dates,
    dailySpend,
    dailyLeads,
    segments: rows,
    totals: {
      spend: totalSpend,
      leads: totalLeads,
      qualityLeads: totalQuality,
      qualityRate: totalLeads !== null && totalQuality !== null && totalLeads > 0 ? totalQuality / totalLeads : null,
      cpql: totalQuality !== null && totalQuality > 0 ? scoredSpend / totalQuality : null,
    },
    spend7,
    leads7,
    costPerLead7: {
      last: cplLast,
      prior: cplPrior,
      change: cplLast !== null && cplPrior !== null ? percentChange(cplLast, cplPrior) : null,
    },
    scoredPeriod: hasScores ? { start: periodStart, end: periodEnd } : null,
  };
}

// ---------------------------------------------------------------------------
// Signals
// ---------------------------------------------------------------------------

type Unit = "inr" | "ratio" | "count";

/** Stored metric code -> the words a reader uses, and how to print its value. */
const METRICS: Record<string, { label: string; unit: Unit }> = {
  cpiql: { label: "cost per lead", unit: "inr" },
  cpl: { label: "cost per lead", unit: "inr" },
  cpql: { label: "cost per quality lead", unit: "inr" },
  spend: { label: "spend", unit: "inr" },
  revenue: { label: "revenue", unit: "inr" },
  roas: { label: "return on ad spend", unit: "ratio" },
  iql: { label: "leads", unit: "count" },
  leads: { label: "leads", unit: "count" },
  sales: { label: "sales", unit: "count" },
  wa: { label: "WhatsApp leads", unit: "count" },
  junk: { label: "junk leads", unit: "count" },
};

export function metricLabel(metric: string | null | undefined): string {
  const key = (metric ?? "").trim().toLowerCase();
  return METRICS[key]?.label ?? (key || "metric");
}

/** A signal value in its own unit: rupees for costs, one decimal for ratios, a count otherwise. */
export function formatMetricValue(metric: string | null | undefined, value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";
  const unit = METRICS[(metric ?? "").trim().toLowerCase()]?.unit ?? "count";
  if (unit === "inr") return formatRupees(value);
  if (unit === "ratio") return value.toFixed(1);
  return Math.abs(value) < 100 && !Number.isInteger(value) ? value.toFixed(1) : formatCount(value);
}

export type SignalTone = "bad" | "warn" | "good" | "info";

export interface SignalText {
  /** One sentence, no trailing period: "NB cost per lead is 41% above baseline". */
  title: string;
  /** The two numbers behind it: "₹4,171 on the latest day, baseline ₹2,950". */
  detail: string;
  tone: SignalTone;
  /** Short status word, so the state never rests on colour alone. */
  status: string;
}

export function signalTone(row: Pick<SignalRow, "direction" | "severity">): SignalTone {
  const direction = (row.direction ?? "").toLowerCase();
  const severity = (row.severity ?? "").toUpperCase();
  if (direction === "favorable" || severity === "POSITIVE") return "good";
  if (severity === "CRITICAL") return "bad";
  if (direction === "adverse" || severity === "WARNING") return "warn";
  return "info";
}

const TONE_RANK: Record<SignalTone, number> = { bad: 0, warn: 1, info: 2, good: 3 };

/** Most serious first: critical, then worse than baseline, then the rest; larger moves first within each. */
export function compareSignals(
  a: Pick<SignalRow, "direction" | "severity" | "pct_change">,
  b: Pick<SignalRow, "direction" | "severity" | "pct_change">,
): number {
  return (
    TONE_RANK[signalTone(a)] - TONE_RANK[signalTone(b)] ||
    Math.abs(b.pct_change ?? 0) - Math.abs(a.pct_change ?? 0)
  );
}

const STATUS_WORD: Record<SignalTone, string> = {
  bad: "Critical",
  warn: "Worse than baseline",
  good: "Better than baseline",
  info: "Flagged",
};

export function describeSignal(row: SignalRow): SignalText {
  const who = (row.entity ?? "").trim() || "A segment";
  const what = metricLabel(row.metric);
  const value = formatMetricValue(row.metric, row.yesterday);
  const baseline = formatMetricValue(row.metric, row.baseline_mean);
  const tone = signalTone(row);

  let title: string;
  if (row.pct_change !== null && Number.isFinite(row.pct_change) && Math.abs(row.pct_change) >= 0.05) {
    title = `${who} ${what} is ${formatChange(row.pct_change)} ${row.pct_change > 0 ? "above" : "below"} baseline`;
  } else if (row.yesterday !== null && row.baseline_mean !== null) {
    title = `${who} ${what} is ${value} against a baseline of ${baseline}`;
  } else {
    title = `${who} ${what} was flagged`;
  }

  const detail =
    row.yesterday !== null && row.baseline_mean !== null
      ? `${value} on the latest day, baseline ${baseline}`
      : row.yesterday !== null
        ? `${value} on the latest day`
        : "No values recorded for this signal";

  return { title, detail, tone, status: STATUS_WORD[tone] };
}

// ---------------------------------------------------------------------------
// Headline
// ---------------------------------------------------------------------------

/** Below this size a change reads as noise, so the sentence says "held steady". */
const STEADY_BELOW = 0.5;

function movement(change: number): string {
  if (Math.abs(change) < STEADY_BELOW) return "held steady";
  return `${change > 0 ? "rose" : "fell"} ${formatChange(change)}`;
}

export interface Headline {
  /** What happened to spend and leads, e.g. "Spend fell 13% and leads fell 5.7% in the last 7 days, so each lead cost 7.9% less." */
  lead: string;
  /** The segment furthest on the wrong side of its baseline, or null when none is. */
  exception: string | null;
}

/**
 * The sentence at the top of the Overview page. It is assembled only from
 * numbers shown elsewhere on that page; when there is less than two weeks of
 * daily data there is nothing to compare, and it returns null.
 */
export function writeHeadline(overview: Overview, signals: readonly SignalRow[]): Headline | null {
  const spend = overview.spend7.change;
  const leads = overview.leads7.change;
  if (spend === null || leads === null) return null;

  let lead = `Spend ${movement(spend)} and leads ${movement(leads)} in the last 7 days`;
  const cost = overview.costPerLead7.change;
  if (cost !== null && Math.abs(cost) >= STEADY_BELOW) {
    lead += `, so each lead cost ${formatChange(cost)} ${cost < 0 ? "less" : "more"}`;
  }
  lead += ".";

  // Same order as the "Needs attention" list, so the sentence and the list name the same signal first.
  const worst = [...signals].sort(compareSignals).find((s) => {
    const tone = signalTone(s);
    return tone === "bad" || tone === "warn";
  });

  return { lead, exception: worst ? `${describeSignal(worst).title}.` : null };
}
