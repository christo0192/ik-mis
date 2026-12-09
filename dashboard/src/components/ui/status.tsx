import * as React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Info,
  Minus,
  TriangleAlert,
} from "lucide-react";

import { cn, formatChange } from "@/lib/format";
import type { Health } from "@/lib/health";

export type Tone = "good" | "warn" | "bad" | "info" | "waiting";

const ICONS = {
  good: { Icon: CircleCheck, className: "text-success-mark" },
  warn: { Icon: TriangleAlert, className: "text-warning-mark" },
  bad: { Icon: CircleAlert, className: "text-danger-mark" },
  info: { Icon: Info, className: "text-muted" },
  waiting: { Icon: Clock, className: "text-muted" },
} as const;

/** Status mark. Always sits beside words that say the same thing, so the state never rests on colour or shape alone. */
export function StatusIcon({ tone, className }: { tone: Tone; className?: string }) {
  const { Icon, className: toneClass } = ICONS[tone];
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={1.5}
      className={cn("h-[18px] w-[18px] shrink-0", toneClass, className)}
    />
  );
}

/** Text colour for a status word next to a StatusIcon. */
export function toneText(tone: Tone): string {
  return tone === "good"
    ? "text-success"
    : tone === "warn"
      ? "text-warning"
      : tone === "bad"
        ? "text-danger"
        : "text-muted";
}

/**
 * A percentage change with its direction as an arrow and in words for screen
 * readers. `goodWhen` says which direction is good news for this measure;
 * leave it out for measures where a move is neither (spend, volume).
 */
export function Delta({
  change,
  goodWhen,
  className,
}: {
  change: number | null;
  goodWhen?: "down" | "up";
  className?: string;
}) {
  if (change === null || !Number.isFinite(change)) {
    return <span className={cn("text-muted", className)}>—</span>;
  }
  const flat = Math.abs(change) < 0.05;
  const up = change > 0;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  const good = !flat && goodWhen !== undefined && (goodWhen === "up") === up;
  const bad = !flat && goodWhen !== undefined && !good;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap font-medium",
        good ? "text-success" : bad ? "text-danger" : "text-foreground",
        className,
      )}
    >
      <Icon aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
      <span className="sr-only">{flat ? "No change, " : up ? "Up " : "Down "}</span>
      {formatChange(change)}
    </span>
  );
}

/** Freshness health as a status tone and as the words shown beside it. */
export const HEALTH_TONE: Record<Health, Tone> = {
  healthy: "good",
  stale: "warn",
  failed: "bad",
  unknown: "waiting",
};

export const HEALTH_WORDS: Record<Health, string> = {
  healthy: "Up to date",
  stale: "Behind schedule",
  failed: "Failed",
  unknown: "Not reporting",
};

/** A status mark with its label, for table cells and list rows. */
export function StatusLabel({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-[13px]", toneText(tone), className)}>
      <StatusIcon tone={tone} className="h-4 w-4" />
      {children}
    </span>
  );
}
