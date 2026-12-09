/**
 * Unit tests for the Overview calculations (overview.ts) and the number
 * formatters they use (format.ts).
 *
 * Run with `npm test`: plain `node --test` on Node's type stripping, same as
 * health.test.ts, so imports carry an explicit `.ts` extension.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { formatChange, formatCount, formatDay, formatRupees, humanize } from "./format.ts";
import {
  buildOverview,
  compareSegments,
  compareWindows,
  describeSignal,
  formatMetricValue,
  percentChange,
  segmentColor,
  segmentKey,
  signalTone,
  writeHeadline,
  type QualityRow,
  type SignalRow,
  type TrendRow,
} from "./overview.ts";

/** `days` consecutive dates ending 2026-12-08. */
function dates(days: number): string[] {
  const end = Date.UTC(2026, 11, 8);
  return Array.from({ length: days }, (_, i) =>
    new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10),
  );
}

/** A flat trend: `prior` per day for the first 7 of 14 days, `last` for the final 7. */
function twoWeeks(segment: string, prior: { spend: number; iql: number }, last: { spend: number; iql: number }): TrendRow[] {
  return dates(14).map((date, i) => ({ date, segment, ...(i < 7 ? prior : last) }));
}

const signal = (over: Partial<SignalRow>): SignalRow => ({
  entity: "NB",
  metric: "cpiql",
  yesterday: 4170.9,
  baseline_mean: 2950,
  pct_change: 41.4,
  direction: "adverse",
  severity: "WARNING",
  ...over,
});

describe("formatters", () => {
  test("formatRupees keeps full rupees with Indian grouping", () => {
    assert.equal(formatRupees(4102.4), "₹4,102");
    assert.equal(formatRupees(153681), "₹1,53,681");
    assert.equal(formatRupees(null), "—");
    assert.equal(formatRupees(Number.NaN), "—");
  });

  test("formatChange is unsigned, one decimal below 10", () => {
    assert.equal(formatChange(-13.1), "13%");
    assert.equal(formatChange(5.72), "5.7%");
    assert.equal(formatChange(41.4), "41%");
    assert.equal(formatChange(6.02), "6%");
    assert.equal(formatChange(9.96), "10%");
    assert.equal(formatChange(null), "—");
  });

  test("formatCount, formatDay, humanize", () => {
    assert.equal(formatCount(3063), "3,063");
    assert.equal(formatCount(undefined), "—");
    assert.equal(formatDay("2026-12-08"), "8 Dec");
    assert.equal(formatDay(null), "—");
    assert.equal(humanize("needs_review"), "Needs review");
    assert.equal(humanize("CRITICAL"), "Critical");
    assert.equal(humanize(null), "—");
  });
});

describe("segment identity", () => {
  test("known names map to their slot whatever the casing", () => {
    assert.equal(segmentKey("LinkedIn"), "linkedin");
    assert.equal(segmentKey("NB"), "nb");
    assert.equal(segmentKey("Non-Brand"), "nb");
    assert.equal(segmentKey("brand"), "brand");
    assert.equal(segmentKey("Discovery"), "discovery");
    assert.equal(segmentKey("YouTube"), "youtube");
    assert.equal(segmentKey("Meta"), "meta");
  });

  test("unknown or missing names are neutral, never a borrowed hue", () => {
    assert.equal(segmentKey("Affiliates"), "other");
    assert.equal(segmentKey(null), "other");
    assert.equal(segmentColor("Affiliates"), "var(--seg-other)");
    assert.equal(segmentColor("NB"), "var(--seg-nb)");
  });

  test("compareSegments keeps the fixed order, unknown last", () => {
    const sorted = ["Meta", "Zeta", "NB", "LinkedIn", "Alpha"].sort(compareSegments);
    assert.deepEqual(sorted, ["LinkedIn", "NB", "Meta", "Alpha", "Zeta"]);
  });
});

describe("windows", () => {
  test("percentChange needs a positive base", () => {
    assert.equal(percentChange(110, 100), 10);
    assert.equal(percentChange(50, 0), null);
    assert.equal(percentChange(Number.NaN, 100), null);
  });

  test("compareWindows sums the last 7 against the 7 before", () => {
    const values = [...new Array(7).fill(100), ...new Array(7).fill(80)];
    const w = compareWindows(values);
    assert.equal(w.last, 560);
    assert.equal(w.prior, 700);
    assert.equal(w.change, -20);
  });

  test("fewer than 14 days gives a total but no comparison", () => {
    const w = compareWindows(new Array(10).fill(10));
    assert.equal(w.last, 70);
    assert.equal(w.change, null);
  });
});

describe("buildOverview", () => {
  const trend: TrendRow[] = [
    ...twoWeeks("LinkedIn", { spend: 1000, iql: 10 }, { spend: 800, iql: 8 }),
    ...twoWeeks("NB", { spend: 500, iql: 2 }, { spend: 600, iql: 2 }),
  ];
  const quality: QualityRow[] = [
    { segment: "LinkedIn", leads: 100, quality_leads: 90, spend_inr: 12000, period_start: "2026-11-25", period_end: "2026-12-08" },
    { segment: "LinkedIn", leads: 20, quality_leads: 10, spend_inr: 2000, period_start: "2026-11-25", period_end: "2026-12-08" },
    { segment: "NB", leads: 30, quality_leads: 0, spend_inr: 7700, period_start: "2026-11-25", period_end: "2026-12-08" },
  ];

  test("rolls campaign rows up to the segment and ranks by spend", () => {
    const o = buildOverview(trend, quality);
    assert.deepEqual(o.segments.map((s) => s.segment), ["LinkedIn", "NB"]);
    const li = o.segments[0];
    assert.equal(li.spend, 14000);
    assert.equal(li.leads, 120);
    assert.equal(li.qualityLeads, 100);
    assert.equal(li.cpql, 140);
    assert.ok(Math.abs((li.qualityRate ?? 0) - 100 / 120) < 1e-9);
  });

  test("no quality leads means no cost per quality lead, not zero", () => {
    const nb = buildOverview(trend, quality).segments[1];
    assert.equal(nb.qualityLeads, 0);
    assert.equal(nb.cpql, null);
  });

  test("shares add up to one and totals match the rows", () => {
    const o = buildOverview(trend, quality);
    assert.ok(Math.abs(o.segments.reduce((t, s) => t + (s.share ?? 0), 0) - 1) < 1e-9);
    assert.equal(o.totals.spend, 21700);
    assert.equal(o.totals.leads, 150);
    assert.equal(o.totals.qualityLeads, 100);
    assert.equal(o.totals.cpql, 217);
    assert.deepEqual(o.scoredPeriod, { start: "2026-11-25", end: "2026-12-08" });
  });

  test("7-day comparisons come from the daily series", () => {
    const o = buildOverview(trend, quality);
    assert.equal(o.dates.length, 14);
    assert.equal(o.spend7.last, 7 * 1400);
    assert.equal(o.spend7.prior, 7 * 1500);
    assert.ok(Math.abs((o.spend7.change ?? 0) - -6.6667) < 1e-3);
    assert.equal(o.leads7.last, 70);
    assert.equal(o.leads7.prior, 84);
    assert.equal(o.costPerLead7.last, 140);
    assert.equal(o.segments[0].spend7.change, -20);
    assert.equal(o.segments[1].spend7.change, 20);
  });

  test("a segment without scores stays out of the scored-period total and has no share", () => {
    const o = buildOverview(
      [...trend, ...twoWeeks("YouTube", { spend: 300, iql: 1 }, { spend: 300, iql: 1 })],
      quality,
    );
    const yt = o.segments.find((s) => s.segment === "YouTube");
    assert.ok(yt);
    assert.equal(yt.scored, false);
    assert.equal(yt.spend, 14 * 300);
    assert.equal(yt.share, null);
    // Total spend is the scored period only, so spend over quality leads equals the cost shown.
    assert.equal(o.totals.spend, 21700);
    assert.equal(o.totals.cpql, 217);
    assert.ok(Math.abs(o.segments.reduce((t, s) => t + (s.share ?? 0), 0) - 1) < 1e-9);
  });

  test("without lead quality scores, spend falls back to the daily series and lead figures stay empty", () => {
    const o = buildOverview(trend, []);
    assert.equal(o.totals.spend, 7 * 1500 + 7 * 1400);
    assert.equal(o.totals.leads, null);
    assert.equal(o.totals.cpql, null);
    assert.equal(o.scoredPeriod, null);
    assert.equal(o.segments[0].leads, null);
  });

  test("segment names join across sources whatever the casing, and gaps are filled with zero", () => {
    const o = buildOverview(
      [
        { date: "2026-12-07", segment: "Meta", spend: 100, iql: 1 },
        { date: "2026-12-08", segment: "NB", spend: 50, iql: null },
      ],
      [{ segment: "meta", leads: 4, quality_leads: 2, spend_inr: 100 }],
    );
    const meta = o.segments.find((s) => s.segment === "Meta");
    assert.ok(meta);
    assert.deepEqual(meta.series, [100, 0]);
    assert.equal(meta.leads, 4);
    assert.deepEqual(o.dailySpend, [100, 50]);
    assert.deepEqual(o.dailyLeads, [1, 0]);
  });

  test("empty input yields an empty, well-formed overview", () => {
    const o = buildOverview([], []);
    assert.deepEqual(o.dates, []);
    assert.deepEqual(o.segments, []);
    assert.equal(o.totals.spend, 0);
    assert.equal(o.spend7.change, null);
  });
});

describe("signals", () => {
  test("a change against baseline becomes a sentence with both numbers behind it", () => {
    const text = describeSignal(signal({}));
    assert.equal(text.title, "NB cost per lead is 41% above baseline");
    assert.equal(text.detail, "₹4,171 on the latest day, baseline ₹2,950");
    assert.equal(text.tone, "warn");
    assert.equal(text.status, "Worse than baseline");
  });

  test("with no change given, the sentence states the two values instead of inventing a percentage", () => {
    const text = describeSignal(
      signal({ entity: "Discovery", metric: "roas", yesterday: 1.1, baseline_mean: 2, pct_change: null }),
    );
    assert.equal(text.title, "Discovery return on ad spend is 1.1 against a baseline of 2.0");
  });

  test("favourable and critical tones", () => {
    assert.equal(signalTone({ direction: "favorable", severity: "POSITIVE" }), "good");
    assert.equal(signalTone({ direction: "adverse", severity: "CRITICAL" }), "bad");
    assert.equal(signalTone({ direction: null, severity: null }), "info");
    const good = describeSignal(
      signal({ entity: "LinkedIn", yesterday: 901.8, baseline_mean: 1200, pct_change: -24.9, direction: "favorable", severity: "POSITIVE" }),
    );
    assert.equal(good.title, "LinkedIn cost per lead is 25% below baseline");
    assert.equal(good.status, "Better than baseline");
  });

  test("an unknown metric keeps its stored name and prints as a count", () => {
    assert.equal(describeSignal(signal({ metric: "ctr_drop", pct_change: null, yesterday: null, baseline_mean: null })).title, "NB ctr_drop was flagged");
    assert.equal(formatMetricValue("unknown", 1234), "1,234");
    assert.equal(formatMetricValue("roas", null), "—");
  });
});

describe("writeHeadline", () => {
  const trend: TrendRow[] = twoWeeks("NB", { spend: 1000, iql: 10 }, { spend: 870, iql: 9.4 });

  test("states both movements and what they did to cost per lead", () => {
    const h = writeHeadline(buildOverview(trend, []), [signal({})]);
    assert.ok(h);
    assert.equal(h.lead, "Spend fell 13% and leads fell 6% in the last 7 days, so each lead cost 7.4% less.");
    assert.equal(h.exception, "NB cost per lead is 41% above baseline.");
  });

  test("picks the largest adverse signal and ignores favourable ones", () => {
    const h = writeHeadline(buildOverview(trend, []), [
      signal({ entity: "LinkedIn", pct_change: -60, direction: "favorable", severity: "POSITIVE" }),
      signal({ entity: "Brand", pct_change: 12 }),
      signal({ entity: "NB", pct_change: 41.4 }),
    ]);
    assert.equal(h?.exception, "NB cost per lead is 41% above baseline.");
  });

  test("a critical signal leads over a larger warning, as in the attention list", () => {
    const h = writeHeadline(buildOverview(trend, []), [
      signal({ entity: "Brand", pct_change: 60, severity: "WARNING" }),
      signal({ entity: "NB", pct_change: 35, severity: "CRITICAL" }),
    ]);
    assert.equal(h?.exception, "NB cost per lead is 35% above baseline.");
  });

  test("no adverse signal, no exception sentence", () => {
    const h = writeHeadline(buildOverview(trend, []), []);
    assert.equal(h?.exception, null);
  });

  test("small moves read as steady and add no cost clause", () => {
    const flat = twoWeeks("NB", { spend: 1000, iql: 10 }, { spend: 1002, iql: 10 });
    const h = writeHeadline(buildOverview(flat, []), []);
    assert.equal(h?.lead, "Spend held steady and leads held steady in the last 7 days.");
  });

  test("less than two weeks of data gives no headline", () => {
    const short = dates(9).map((date) => ({ date, segment: "NB", spend: 100, iql: 1 }));
    assert.equal(writeHeadline(buildOverview(short, []), [signal({})]), null);
  });
});
