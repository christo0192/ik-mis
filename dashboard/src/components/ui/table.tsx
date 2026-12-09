import * as React from "react";

import { cn } from "@/lib/format";

/**
 * Table primitives. Wrap <Table> in <TableScroll> so a wide table scrolls
 * inside its own panel instead of pushing the page sideways.
 *
 * Numbers go in `numeric` cells: right-aligned, so digits line up in a column.
 */

export function TableScroll({
  className,
  label = "Table",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  /** Names the scrolling region for screen readers, e.g. "Keywords waiting for review". */
  label?: string;
}) {
  return (
    // Focusable so a keyboard user can scroll a wide table sideways in every browser.
    // `relative` keeps screen-reader-only text inside the scroller: it is absolutely
    // positioned, and without a positioned ancestor it would widen the whole page.
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn(
        "scroll-thin relative w-full overflow-x-auto rounded-xl border border-border bg-surface",
        className,
      )}
      {...props}
    />
  );
}

export function Table({ className, ...props }: React.HTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-sm", className)} {...props} />;
}

export function TableHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={className} {...props} />;
}

export function TableBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody
      className={cn(
        "[&:last-child>tr:last-child>*]:border-b-0 [&>tr:hover>*]:bg-raised [&>tr>*]:transition-colors",
        className,
      )}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={className} {...props} />;
}

export function TableHead({
  className,
  numeric = false,
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "whitespace-nowrap border-b border-border px-3 py-3 align-bottom text-xs font-medium leading-4 text-muted first:pl-6 last:pr-6",
        numeric ? "text-right" : "text-left",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({
  className,
  numeric = false,
  rowHeader = false,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  numeric?: boolean;
  /** The cell that names its row (the keyword, the campaign): rendered as a row header. */
  rowHeader?: boolean;
}) {
  const classes = cn(
    "border-b border-line-soft px-3 py-3 align-middle text-secondary first:pl-6 last:pr-6",
    numeric ? "whitespace-nowrap text-right" : "text-left",
    // A th is bold by default; keep the cell weight unless the caller sets one.
    rowHeader && !/(^|\s)font-(normal|medium|semibold)(\s|$)/.test(className ?? "") && "font-normal",
    className,
  );
  return rowHeader ? (
    <th scope="row" className={classes} {...props} />
  ) : (
    <td className={classes} {...props} />
  );
}
