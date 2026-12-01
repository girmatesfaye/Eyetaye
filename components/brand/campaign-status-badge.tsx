import type { BrandCampaignLifecycleStage } from "@/lib/brand/campaigns-math";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STAGE_META: Record<
  BrandCampaignLifecycleStage,
  { label: string; description: string; badgeClass: string }
> = {
  DRAFT: {
    label: "Draft",
    description: "Save edits and submit for admin review when ready.",
    badgeClass: "border-surface-border bg-subtle text-copy-secondary",
  },
  SUBMITTED: {
    label: "Submitted for review",
    description: "An admin is reviewing your campaign brief and rights confirmation.",
    badgeClass: "border-brand/40 bg-brand-dim text-brand",
  },
  CHANGES_REQUESTED: {
    label: "Changes requested",
    description: "Review the admin feedback below, update your draft, and resubmit.",
    badgeClass: "border-state-warning/40 bg-state-warning/10 text-state-warning",
  },
  REJECTED: {
    label: "Rejected",
    description: "This campaign was rejected and is read-only. You can create a new draft instead.",
    badgeClass: "border-state-error/40 bg-state-error/10 text-state-error",
  },
  AWAITING_DEPOSIT: {
    label: "Approved · Awaiting deposit",
    description: "Content approved. Transfer the campaign budget with your deposit reference code to go live.",
    badgeClass: "border-state-warning/40 bg-state-warning/10 text-state-warning",
  },
  LIVE: {
    label: "Live",
    description: "Creators can discover this campaign and submit verified clips.",
    badgeClass: "border-state-success/40 bg-state-success/10 text-state-success",
  },
  SETTLING: {
    label: "Settling",
    description: "Campaign window ended. Final API views and creator payouts are being calculated.",
    badgeClass: "border-state-warning/40 bg-state-warning/10 text-state-warning",
  },
  CLOSED: {
    label: "Closed",
    description: "Final payouts and any unspent budget refund have been recorded in the ledger.",
    badgeClass: "border-surface-border bg-subtle text-copy-muted",
  },
};

export function getBrandStageMeta(stage: BrandCampaignLifecycleStage) {
  return STAGE_META[stage];
}

export function BrandStageBadge({
  stage,
  className,
}: {
  stage: BrandCampaignLifecycleStage;
  className?: string;
}) {
  const meta = STAGE_META[stage];
  return (
    <Badge
      variant="outline"
      className={cn("rounded-xl px-2.5 py-0.5 text-xs font-semibold", meta.badgeClass, className)}
    >
      {meta.label}
    </Badge>
  );
}

