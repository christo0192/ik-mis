import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZE = 25;

export function pageSlice<T>(items: T[], page: number, size = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const safePage = Math.max(1, Math.min(Math.trunc(page) || 1, totalPages));
  return {
    page: safePage,
    totalPages,
    items: items.slice((safePage - 1) * size, safePage * size),
  };
}

const STEP =
  "inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-[13px] font-medium";

export function Pagination({
  page,
  totalPages,
  total,
  params = {},
}: {
  page: number;
  totalPages: number;
  total: number;
  params?: Record<string, string | undefined>;
}) {
  if (total === 0) return null;
  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, total);
  const href = (next: number) =>
    `?${new URLSearchParams(
      Object.entries({ ...params, page: String(next) }).filter(
        (entry): entry is [string, string] => Boolean(entry[1]),
      ),
    ).toString()}`;

  return (
    <nav
      aria-label="Pagination"
      className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted"
    >
      <p>
        <span className="font-medium text-foreground">
          {start.toLocaleString("en-IN")} to {end.toLocaleString("en-IN")}
        </span>{" "}
        of {total.toLocaleString("en-IN")}
        {totalPages > 1 ? `, page ${page} of ${totalPages}` : ""}
      </p>
      {totalPages > 1 ? (
        <div className="flex gap-2">
          {page > 1 ? (
            <Link
              href={href(page - 1)}
              className={`${STEP} text-foreground transition-colors duration-150 hover:bg-sunken`}
            >
              <ChevronLeft aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> Previous
            </Link>
          ) : (
            <span className={`${STEP} text-muted opacity-60`}>
              <ChevronLeft aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> Previous
            </span>
          )}
          {page < totalPages ? (
            <Link
              href={href(page + 1)}
              className={`${STEP} text-foreground transition-colors duration-150 hover:bg-sunken`}
            >
              Next <ChevronRight aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            </Link>
          ) : (
            <span className={`${STEP} text-muted opacity-60`}>
              Next <ChevronRight aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
            </span>
          )}
        </div>
      ) : null}
    </nav>
  );
}
