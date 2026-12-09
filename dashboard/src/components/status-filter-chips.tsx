"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { chipClass } from "@/components/ui/misc";

/**
 * URL-addressable status filter chips (e.g. `/generation?status=needs_review`)
 * per docs/dashboard-vision.md §4: every filter resolves to a linkable URL,
 * never client-only state.
 */
export function StatusFilterChips({
  options,
  paramName = "status",
  allLabel = "All",
  ariaLabel = "Filter by status",
}: {
  options: Array<{ value: string; label: string }>;
  paramName?: string;
  allLabel?: string;
  ariaLabel?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get(paramName) ?? "";

  function hrefFor(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(paramName, value);
    else params.delete(paramName);
    // A different filter has its own page count: start it at page 1.
    params.delete("page");
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={ariaLabel}>
      <Link
        href={hrefFor("")}
        aria-current={current === "" ? "true" : undefined}
        className={chipClass(current === "")}
      >
        {allLabel}
      </Link>
      {options.map((opt) => (
        <Link
          key={opt.value}
          href={hrefFor(opt.value)}
          aria-current={current === opt.value ? "true" : undefined}
          className={chipClass(current === opt.value)}
        >
          {opt.label}
        </Link>
      ))}
    </div>
  );
}
