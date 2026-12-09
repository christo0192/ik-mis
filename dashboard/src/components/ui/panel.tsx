import Link from "next/link";
import { ArrowRight } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/format";

/** Link in the accent colour with a trailing arrow, for "see the full list" exits from a panel. */
export function MoreLink({
  href,
  children,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-accent hover:underline",
        className,
      )}
    >
      {children}
      <ArrowRight aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
    </Link>
  );
}

/** Panel title row: heading, a quiet line of context beside it, an optional exit link on the right. */
export function PanelHeader({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: React.ReactNode;
  /** Right-aligned content, usually a MoreLink or a chart key. */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-3 gap-y-1 px-6 pt-5", className)}>
      <h2 className="text-[15px] font-semibold leading-5 text-foreground">{title}</h2>
      {description ? <p className="min-w-0 flex-1 text-[13px] text-muted">{description}</p> : <span className="flex-1" />}
      {children}
    </div>
  );
}
