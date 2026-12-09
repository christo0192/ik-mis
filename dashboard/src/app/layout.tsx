import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import "./globals.css";

import { DataStatus, ReviewCount } from "@/components/shell/sidebar-status";
import { SidebarNav } from "@/components/sidebar-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { THEME_SCRIPT } from "@/lib/theme";

// latin-ext carries the rupee sign (U+20B9), which every money figure uses.
const plexSans = IBM_Plex_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Marketing intelligence",
    template: "%s · Marketing intelligence",
  },
  description:
    "Spend, leads and lead quality by segment, the review queue for generated ad content, the campaign registry and market research, read from BigQuery.",
};


function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 rounded-lg">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-[#f4f5f7] p-1">
        <Image
          src="/ik-logo.png"
          alt=""
          width={36}
          height={26}
          priority
          className="h-auto w-full object-contain"
        />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground">
          Marketing intelligence
        </span>
        <span className="block truncate text-xs leading-4 text-muted">Interview Kickstart</span>
      </span>
    </Link>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${plexSans.variable} ${plexMono.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full bg-background text-foreground">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-border focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:font-medium"
        >
          Skip to content
        </a>

        <div className="md:grid md:min-h-screen md:grid-cols-[248px_minmax(0,1fr)]">
          {/* Sidebar: full-height surface, inner column sticks to the viewport. */}
          <div className="hidden border-r border-border bg-surface md:block">
            {/* Scrolls on its own when the window is short or zoomed, so the footer stays reachable. */}
            <div className="scroll-thin sticky top-0 flex h-screen flex-col overflow-y-auto px-3 pb-4 pt-5">
              <div className="px-2 pb-1">
                <Brand />
              </div>
              <SidebarNav
                reviewCount={
                  <Suspense fallback={null}>
                    <ReviewCount />
                  </Suspense>
                }
              />
              <div className="mt-auto shrink-0 space-y-3 border-t border-line-soft pt-3">
                <Suspense fallback={null}>
                  <DataStatus />
                </Suspense>
                <div className="flex items-center justify-between gap-2 px-2">
                  <span className="text-xs text-muted">Theme</span>
                  <ThemeToggle />
                </div>
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col">
            {/* Small screens: brand and theme on top, the six sections along the bottom. */}
            <header className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 md:hidden">
              <Brand />
              <ThemeToggle />
            </header>

            <main
              id="main"
              tabIndex={-1}
              className="focus:outline-none w-full min-w-0 max-w-[1280px] flex-1 px-4 pb-24 pt-6 sm:px-6 md:px-9 md:pb-14 md:pt-7"
            >
              {children}
            </main>
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface md:hidden">
          <SidebarNav mobile />
        </div>
      </body>
    </html>
  );
}
