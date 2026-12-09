import * as React from "react";

import { cn } from "@/lib/format";

type BadgeVariant =
  | "default"
  | "outline"
  | "critical"
  | "high"
  | "medium"
  | "low"
  | "success"
  | "info"
  | "accent";

const VARIANTS: Record<BadgeVariant, string> = {
  default: "bg-sunken text-secondary border-transparent",
  outline: "border-border text-muted",
  critical: "bg-danger-soft text-danger border-transparent",
  high: "bg-warning-soft text-warning border-transparent",
  medium: "bg-sunken text-secondary border-transparent",
  low: "bg-sunken text-muted border-transparent",
  success: "bg-success-soft text-success border-transparent",
  info: "bg-info-soft text-info border-transparent",
  accent: "bg-accent-soft text-accent-ink border-transparent",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium leading-4",
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

/** Map an urgency string to a badge variant (CRITICAL=red, HIGH=amber, else slate). */
export function urgencyVariant(urgency: string | null | undefined): BadgeVariant {
  switch ((urgency ?? "").toUpperCase()) {
    case "CRITICAL":
      return "critical";
    case "HIGH":
      return "high";
    case "MEDIUM":
      return "medium";
    default:
      return "low";
  }
}

/** Map a review-queue / asset status to a badge variant. */
export function statusVariant(status: string | null | undefined): BadgeVariant {
  switch ((status ?? "").toLowerCase()) {
    case "approved":
    case "launched":
    case "active":
      return "success";
    case "rejected":
    case "archived":
    case "failed":
      return "critical";
    case "needs_review":
    case "borderline":
    case "partial":
    case "paused":
      return "high";
    case "proposed":
      return "info";
    default:
      return "outline";
  }
}

/** Map a relevance verdict to a badge variant. */
export function verdictVariant(verdict: string | null | undefined): BadgeVariant {
  switch ((verdict ?? "").toLowerCase()) {
    case "relevant":
      return "success";
    case "borderline":
      return "high";
    case "irrelevant":
      return "critical";
    default:
      return "outline";
  }
}

// Keyword provenance: AI-generated, Keyword-Planner-sourced, or both.
// A null source (candidate produced before the Planner path existed / was on)
// reads as "AI".
export function sourceLabel(source: string | null | undefined): string {
  switch ((source ?? "").toLowerCase()) {
    case "keyword_planner":
      return "Planner";
    case "both":
      return "Both";
    default:
      return "AI";
  }
}

/** Provenance is a category, not a state, so it never wears a status colour. */
export function sourceVariant(source: string | null | undefined): BadgeVariant {
  switch ((source ?? "").toLowerCase()) {
    case "keyword_planner":
    case "both":
      return "default";
    default:
      return "outline";
  }
}
