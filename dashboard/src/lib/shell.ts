import "server-only";

import { cache } from "react";

import { getReviewQueuePressure } from "@/lib/ce-queries";
import { getPmisFreshness } from "@/lib/pmis-queries";

/**
 * Per-request memoised reads shared by the app shell (sidebar) and the pages.
 * The sidebar shows the review count and the data date on every page; the
 * Overview page needs the same two values. `cache` makes them one BigQuery
 * round-trip per request instead of two.
 */
export const getReviewPressureOnce = cache(getReviewQueuePressure);
export const getPmisFreshnessOnce = cache(getPmisFreshness);
