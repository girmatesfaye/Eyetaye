import { Suspense } from "react";
import { CreatorAppealsView } from "@/components/creator/creator-appeals-view";
import { CreatorWorkspacePageHeader } from "@/components/layout/creator-workspace-page-header";

export default function AppealsPage() {
  return (
    <div className="space-y-6">
      <CreatorWorkspacePageHeader title="Appeals" />
      <Suspense fallback={null}>
        <CreatorAppealsView />
      </Suspense>
    </div>
  );
}
