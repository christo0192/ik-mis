"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { cn } from "@/lib/format";

/** Underlined tab strip driven by a URL query param (e.g. `?tab=copy`), so every tab is linkable. */
export function QueryTabs({
  options,
  paramName = "tab",
  defaultValue,
  ariaLabel = "Views",
}: {
  options: Array<{ value: string; label: string; count?: number }>;
  paramName?: string;
  defaultValue: string;
  ariaLabel?: string;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get(paramName) ?? defaultValue;

  function hrefFor(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === defaultValue) params.delete(paramName);
    else params.set(paramName, value);
    // A different view has its own page count: start it at page 1.
    params.delete("page");
    const qs = params.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  return (
    <nav
      className={tabStripClass}
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const active = current === opt.value;
        return (
          <Link
            key={opt.value}
            href={hrefFor(opt.value)}
            aria-current={active ? "page" : undefined}
            className={tabClass(active)}
          >
            {opt.label}
            {opt.count !== undefined ? (
              <span className="text-xs font-normal text-muted">
                <span className="sr-only">, </span>
                {opt.count.toLocaleString("en-IN")}
                <span className="sr-only"> {opt.count === 1 ? "item" : "items"}</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The strip the tabs sit in. Its baseline is an inset shadow, not a border, so
 * the active tab's underline can sit on top of it without the tab overhanging
 * the strip: an overhang of even 1px makes a horizontal scroller grow a
 * vertical scrollbar.
 */
export const tabStripClass =
  "scroll-thin relative flex gap-6 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)]";

/** Underline tab look shared with the Market intelligence section tabs. */
export function tabClass(active: boolean): string {
  return cn(
    "flex shrink-0 items-baseline gap-2 border-b-2 pb-3 text-sm font-medium transition-colors duration-150 focus-visible:-outline-offset-2",
    active
      ? "border-foreground text-foreground"
      : "border-transparent text-secondary hover:text-foreground",
  );
}
