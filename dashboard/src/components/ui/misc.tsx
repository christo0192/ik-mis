import * as React from "react";

import { cn } from "@/lib/format";

/** External link that always opens in a new tab with safe rel attributes. */
export function ExtLink({
  href,
  children,
  className,
  label = "Open",
}: {
  href: string | null | undefined;
  children?: React.ReactNode;
  className?: string;
  label?: string;
}) {
  if (!href) return <span className="text-muted">—</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1 font-medium text-accent hover:underline",
        className,
      )}
    >
      {children ?? label}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-3 w-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7 17 17 7" />
        <path d="M7 7h10v10" />
      </svg>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** The one h1 of a page: what this screen is, and one line on what it covers. */
export function PageHeader({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  /** Right-aligned controls for the page (filters, links). */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-foreground">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-[72ch] text-[13px] text-muted">{description}</p>
        ) : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-3">{children}</div> : null}
    </div>
  );
}

/** Heading for a section inside a page (h2). */
export function SectionHeading({
  title,
  description,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3", className)}>
      <h2 className="text-[15px] font-semibold leading-5 text-foreground">{title}</h2>
      {description ? (
        <p className="mt-0.5 max-w-[72ch] text-[13px] text-muted">{description}</p>
      ) : null}
    </div>
  );
}

/** The query ran and returned nothing. */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center text-[13px] text-muted">
      {message}
    </div>
  );
}

const KPI_COLUMNS: Record<2 | 3 | 4 | 5, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "sm:grid-cols-3 lg:grid-cols-5",
};

/**
 * A row of headline figures in one panel, separated by hairlines rather than
 * drawn as separate cards. The 1px gaps over the border colour are the dividers.
 */
export function KpiStrip({
  columns = 4,
  className,
  children,
}: {
  columns?: 2 | 3 | 4 | 5;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border",
        KPI_COLUMNS[columns],
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * One headline figure: a label, the number, and a line of context. The number
 * is plain ink; only a real warning or failure colours it.
 */
export function KpiCard({
  label,
  value,
  hint,
  accent = "default",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  accent?: "default" | "emerald" | "indigo" | "warning" | "danger";
}) {
  const valueColor =
    accent === "warning" ? "text-warning" : accent === "danger" ? "text-danger" : "text-foreground";
  return (
    <div className="bg-surface px-6 py-5">
      <p className="text-[13px] text-secondary">{label}</p>
      <p
        className={cn(
          "my-1 text-[28px] font-medium leading-9 tracking-[-0.015em]",
          valueColor,
        )}
      >
        {value}
      </p>
      {hint ? <p className="text-[13px] text-muted">{hint}</p> : null}
    </div>
  );
}

/** Shared look for filter chips, whether rendered by a server or a client component. */
export function chipClass(active: boolean): string {
  return cn(
    "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors duration-150",
    active
      ? "border-foreground bg-foreground font-medium text-on-ink"
      : "border-border bg-surface text-secondary hover:text-foreground",
  );
}

/** Chip list for short string arrays (skills, tools, etc.). */
export function ChipList({
  items,
  emptyText = "—",
  className,
}: {
  items: string[];
  emptyText?: string;
  className?: string;
}) {
  if (!items || items.length === 0) {
    return <span className="text-sm text-muted">{emptyText}</span>;
  }
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {items.map((item, i) => (
        <span
          key={`${item}-${i}`}
          className="inline-flex items-center rounded-md bg-sunken px-2 py-0.5 text-xs font-medium leading-4 text-secondary"
        >
          {item}
        </span>
      ))}
    </div>
  );
}
