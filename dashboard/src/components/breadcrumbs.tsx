import Link from "next/link";

export interface Crumb {
  label: string;
  href?: string;
}

/** Simple breadcrumb trail for the drill-down chain (segment -> campaign -> asset). */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-[13px]">
      <ol className="flex flex-wrap items-center gap-2">
      {items.map((item, i) => (
        <li key={`${item.label}-${i}`} className="flex min-w-0 items-center gap-2">
          {i > 0 ? (
            <span aria-hidden="true" className="text-muted">
              /
            </span>
          ) : null}
          {item.href ? (
            <Link href={item.href} className="text-muted transition-colors duration-150 hover:text-foreground">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="break-all font-medium text-foreground">
              {item.label}
            </span>
          )}
        </li>
      ))}
      </ol>
    </nav>
  );
}
