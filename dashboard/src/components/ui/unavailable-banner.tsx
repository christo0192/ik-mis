import { TriangleAlert } from "lucide-react";

/**
 * "This read did not run" notice, distinct from EmptyState (the read ran and
 * returned nothing). Shown wherever a query comes back with an error from
 * `safeQuery`, so a failed read is never dressed up as a clean zero.
 */
export function UnavailableBanner({ label, error }: { label: string; error: string }) {
  return (
    <div role="status" className="flex gap-3 rounded-xl border border-border bg-surface p-4">
      <TriangleAlert
        aria-hidden="true"
        strokeWidth={1.5}
        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-warning-mark"
      />
      <div className="min-w-0">
        <p className="font-medium text-foreground">
          Could not read <span className="font-mono text-[13px]">{label}</span>
        </p>
        <p className="mt-0.5 text-[13px] text-muted">
          Nothing is shown here rather than a zero. The pipeline may not have written this table
          yet.
        </p>
        <p className="mt-2 break-words font-mono text-xs leading-5 text-muted">{error}</p>
      </div>
    </div>
  );
}
