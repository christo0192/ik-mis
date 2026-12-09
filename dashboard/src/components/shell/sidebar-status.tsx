import Link from "next/link";

import { cn, formatDate } from "@/lib/format";
import { judgeFreshness } from "@/lib/health";
import { getPmisFreshnessOnce, getReviewPressureOnce } from "@/lib/shell";

/** Count beside "Review queue" in the sidebar. Renders nothing when there is nothing waiting or the tables are unreachable. */
export async function ReviewCount() {
  const pressure = await getReviewPressureOnce();
  if (pressure.unavailable.length === 3 || pressure.total === 0) return null;
  // With part of the queue unreachable the number is a floor, shown as "12+".
  const partial = pressure.unavailable.length > 0;
  return (
    <>
      <span aria-hidden="true">
        {pressure.total.toLocaleString("en-IN")}
        {partial ? "+" : ""}
      </span>
      <span className="sr-only">
        , {partial ? "at least " : ""}
        {pressure.total} waiting
      </span>
    </>
  );
}

/** Sidebar footer: how recent the spend and lead data is, in words as well as a dot. */
export async function DataStatus() {
  const latest = await getPmisFreshnessOnce();
  const [judged] = judgeFreshness([
    { table: "pmis_daily_segment_facts" as const, latest_date: latest },
  ]);

  const line =
    judged.health === "healthy"
      ? "Spend and leads are up to date"
      : judged.health === "stale"
        ? "Spend and leads are behind schedule"
        : "The spend table is not reporting";

  return (
    <Link
      href="/runs"
      className="block rounded-lg px-2 py-1 transition-colors duration-150 hover:bg-sunken/60"
    >
      <span className="flex items-center gap-2 text-[13px] font-medium text-foreground">
        <span
          aria-hidden="true"
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            judged.health === "healthy"
              ? "bg-success-mark"
              : judged.health === "stale"
                ? "bg-warning-mark"
                : "bg-muted",
          )}
        />
        {latest ? `Data through ${formatDate(latest)}` : "No spend data"}
      </span>
      <span className="mt-0.5 block pl-4 text-xs leading-4 text-muted">{line}</span>
    </Link>
  );
}
