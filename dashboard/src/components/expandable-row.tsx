"use client";

import { ChevronRight } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/format";

/**
 * A table row with a second row of detail that opens beneath it. The cells and
 * the detail are rendered on the server and passed in; this component only
 * holds the open state, so the page stays a Server Component.
 *
 * Renders a leading cell with the toggle, so the table needs one extra, empty
 * header cell at the start and `colSpan` must count it.
 */
export function ExpandableRow({
  children,
  detail,
  colSpan,
  label,
  defaultOpen = false,
}: {
  /** The row's own <td> cells. */
  children: React.ReactNode;
  /** Content of the detail row. */
  detail: React.ReactNode;
  /** Total columns in the table, including the toggle column. */
  colSpan: number;
  /** What the row is, for the toggle's accessible name: "Details for {label}". */
  label: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const id = React.useId();

  return (
    <>
      <tr className={open ? "[&>*]:border-b-transparent" : undefined}>
        <td className="w-10 border-b border-line-soft py-2 pl-4 pr-0 align-top">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            aria-label={`Details for ${label}`}
            onClick={() => setOpen((v) => !v)}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-sunken hover:text-foreground"
          >
            <ChevronRight
              aria-hidden="true"
              strokeWidth={1.5}
              className={cn(
                "h-4 w-4 transition-transform duration-150 motion-reduce:transition-none",
                open && "rotate-90",
              )}
            />
          </button>
        </td>
        {children}
      </tr>
      {open ? (
        <tr id={id}>
          <td colSpan={colSpan} className="border-b border-line-soft bg-raised pb-5 pl-15 pr-6 pt-1">
            {detail}
          </td>
        </tr>
      ) : null}
    </>
  );
}
