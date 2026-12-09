"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { Check, X } from "lucide-react";

import { cn } from "@/lib/format";

export type ReviewTable = "keyword_candidates" | "ad_copy_drafts" | "audience_angles";

/**
 * Approve/Reject controls for one review-queue row. Posts to the dashboard's
 * only write route (src/app/api/generation/review/route.ts), then refreshes
 * the server component tree so the row reflects the new status.
 */
export function ApproveRejectButtons({
  table,
  where,
  status,
  label,
}: {
  table: ReviewTable;
  where: Record<string, string>;
  status: string | null;
  /** What the row is (the keyword, the headline), so each button has its own name for a screen reader. */
  label?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<"approved" | "rejected" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState<"approved" | "rejected" | null>(null);

  async function act(next: "approved" | "rejected") {
    // The buttons stay focusable while saving or once chosen, so guard here.
    if (busy !== null || status === next) return;
    setError(null);
    setSaved(null);
    setBusy(next);
    try {
      const res = await fetch("/api/generation/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table, status: next, where }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      router.refresh();
      setSaved(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }

  const isApproved = status === "approved";
  const isRejected = status === "rejected";
  const approveWord = busy === "approved" ? "Saving" : isApproved ? "Approved" : "Approve";
  const rejectWord = busy === "rejected" ? "Saving" : isRejected ? "Rejected" : "Reject";
  const named = (word: string) => (label ? `${word} ${label}` : undefined);

  const base =
    "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-colors duration-150 aria-disabled:cursor-not-allowed";

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-disabled={busy !== null || isApproved}
          aria-pressed={isApproved}
          aria-label={named(approveWord)}
          onClick={() => act("approved")}
          className={cn(
            base,
            isApproved
              ? "border-transparent bg-success-soft text-success"
              : "border-border bg-surface text-foreground hover:bg-sunken aria-disabled:opacity-60",
          )}
        >
          <Check aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
          {approveWord}
        </button>
        <button
          type="button"
          aria-disabled={busy !== null || isRejected}
          aria-pressed={isRejected}
          aria-label={named(rejectWord)}
          onClick={() => act("rejected")}
          className={cn(
            base,
            isRejected
              ? "border-transparent bg-danger-soft text-danger"
              : "border-border bg-surface text-secondary hover:bg-sunken hover:text-foreground aria-disabled:opacity-60",
          )}
        >
          {isRejected ? <X aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" /> : null}
          {rejectWord}
        </button>
      </div>
      {/* Announces the result of a save; the visible change is the button itself. */}
      <span role="status" className="sr-only">
        {saved ? `${saved === "approved" ? "Approved" : "Rejected"}${label ? ` ${label}` : ""}. Saved.` : ""}
      </span>
      {error ? (
        <span role="alert" className="max-w-56 text-xs leading-4 text-danger">
          {error}
        </span>
      ) : null}
    </div>
  );
}
