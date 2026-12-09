"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { tabClass } from "@/components/query-tabs";

const TABS = [
  { href: "/intelligence", label: "Priorities" },
  { href: "/intelligence/jobs", label: "Job market" },
  { href: "/intelligence/social", label: "Social signals" },
  { href: "/intelligence/blog", label: "Blog signals" },
  { href: "/intelligence/competitor", label: "Competitors" },
];

/** Condensed sub-tab strip for the Intelligence section (former standalone pages). */
export function IntelligenceTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Market intelligence sections"
      className="scroll-thin relative mb-6 flex gap-6 overflow-x-auto border-b border-border"
    >
      {TABS.map((tab) => {
        const active =
          tab.href === "/intelligence"
            ? pathname === "/intelligence"
            : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={tabClass(active)}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
