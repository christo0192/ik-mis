import type { Metadata } from "next";

import { IntelligenceTabs } from "@/components/intelligence-tabs";
import { PageHeader } from "@/components/ui/misc";

// The template is restated here: a layout that sets a title stops the root
// template from reaching the pages below it.
export const metadata: Metadata = {
  title: { default: "Market intelligence", template: "%s · Marketing intelligence" },
};

/**
 * Market intelligence shell: the page heading and the tab strip shared by the
 * five research views (priorities, job market, social, blog, competitors).
 */
export default function IntelligenceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader
        title="Market intelligence"
        description="What the latest research run found in the job market, in communities and publications, and at competitors."
        className="mb-4"
      />
      <IntelligenceTabs />
      {children}
    </>
  );
}
