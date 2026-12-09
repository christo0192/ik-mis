/** Placeholder in the shape of a page: a title, a row of figures, a table. */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-md bg-sunken" />
        <div className="h-4 w-[min(80%,480px)] rounded bg-sunken" />
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-[108px] bg-surface" />
        ))}
      </div>
      <div className="rounded-xl border border-border bg-surface">
        <div className="h-11 border-b border-border" />
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <div key={item} className="mx-6 h-12 border-b border-line-soft last:border-0" />
        ))}
      </div>
      <span className="sr-only">Loading data</span>
    </div>
  );
}
