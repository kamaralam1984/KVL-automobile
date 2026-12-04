import { Suspense } from "react";
import { PageHeading } from "@/components/ui/page-heading";
import { CompareView } from "@/components/compare/compare-view";

export default function ComparePage() {
  return (
    <>
      <PageHeading
        eyebrow="Research / 10"
        title="Vehicle Comparison"
        description="Place up to three vehicles side by side. Use your own garage entries or illustrative segment profiles; missing figures are shown as not provided, never as zero."
      />
      <Suspense fallback={<div className="skeleton h-[520px]" aria-label="Loading comparison" />}>
        <CompareView />
      </Suspense>
    </>
  );
}
