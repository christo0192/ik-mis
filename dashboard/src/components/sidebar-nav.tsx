"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import {
  Activity,
  ChartColumn,
  FolderKanban,
  House,
  ListChecks,
  Telescope,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/format";

interface NavItem {
  href: string;
  label: string;
  /** Short label for the narrow mobile bar. */
  short: string;
  icon: LucideIcon;
}

/**
 * Labels are written for the reader, not the pipeline: the routes keep their
 * original paths (/generation, /registry, /intelligence, /runs) so every
 * existing link and bookmark still works.
 */
const GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Results",
    items: [
      { href: "/", label: "Overview", short: "Overview", icon: House },
      { href: "/performance", label: "Performance", short: "Results", icon: ChartColumn },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/generation", label: "Review queue", short: "Review", icon: ListChecks },
      { href: "/registry", label: "Campaigns", short: "Campaigns", icon: FolderKanban },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/intelligence", label: "Market intelligence", short: "Market", icon: Telescope },
      { href: "/runs", label: "Pipeline", short: "Pipeline", icon: Activity },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** "page" on the section's own page, "true" on a page inside it (a campaign under Review queue). */
function current(active: boolean, pathname: string, href: string): "page" | "true" | undefined {
  if (!active) return undefined;
  return pathname === href ? "page" : "true";
}

export function SidebarNav({
  mobile = false,
  reviewCount,
}: {
  mobile?: boolean;
  /** Server-rendered count of items waiting for review, shown beside "Review queue". */
  reviewCount?: React.ReactNode;
}) {
  const pathname = usePathname();

  if (mobile) {
    return (
      <nav aria-label="Primary" className="grid grid-cols-6">
        {GROUPS.flatMap((group) => group.items).map((item) => {
          const active = isActive(pathname, item.href);
          const ItemIcon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current(active, pathname, item.href)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[11px] leading-4 transition-colors duration-150 focus-visible:-outline-offset-2",
                active ? "font-medium text-foreground" : "text-muted",
              )}
            >
              <ItemIcon aria-hidden="true" strokeWidth={1.5} className="h-[18px] w-[18px]" />
              <span className="max-w-full truncate">{item.short}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Primary">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-2 pb-2 pt-4 text-xs leading-4 text-muted">{group.label}</p>
          <ul>
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const ItemIcon = item.icon;
              return (
                <li key={item.href} className="mb-0.5">
                  <Link
                    href={item.href}
                    aria-current={current(active, pathname, item.href)}
                    className={cn(
                      "flex h-[34px] items-center gap-2.5 rounded-lg px-2 transition-colors duration-150",
                      active
                        ? "bg-sunken font-medium text-foreground"
                        : "text-secondary hover:bg-sunken/60 hover:text-foreground",
                    )}
                  >
                    <ItemIcon
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="h-[18px] w-[18px] shrink-0"
                    />
                    <span className="truncate">{item.label}</span>
                    {item.href === "/generation" && reviewCount ? (
                      <span
                        className={cn(
                          "ml-auto text-xs",
                          active ? "text-foreground" : "text-muted",
                        )}
                      >
                        {reviewCount}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
