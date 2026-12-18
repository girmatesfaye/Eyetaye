import { Suspense } from "react";
import { CreatorAppealsView } from "@/components/creator/creator-appeals-view";

export default function AppealsPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Appeals</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review your rejected clips and appeal decisions you disagree with.
          Each submission can be appealed once.
        </p>
      </div>
      <Suspense fallback={null}>
        <CreatorAppealsView />
      </Suspense>
    </div>
  );
}
