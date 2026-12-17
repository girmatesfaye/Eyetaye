import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import {
  BrandOperationError,
  getBrandCampaignDetail,
} from "@/lib/brand/campaigns";
// Reads the runtime JAMI_BRAND_CHECKOUT_ENABLED system setting to gate online checkout UI.
import { isFeatureEnabled, SYSCODES } from "@/lib/system-settings";
import { BrandCampaignDetail } from "@/components/brand/brand-campaign-detail";

export const instant = false;

export default async function BrandCampaignDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const { id } = await props.params;

  let detail: Awaited<ReturnType<typeof getBrandCampaignDetail>>;
  try {
    detail = await getBrandCampaignDetail(session.userId, id);
  } catch (error) {
    if (error instanceof BrandOperationError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  // Checks whether JamiDev online checkout is enabled in SystemSetting.
  const jamiCheckoutEnabled = await isFeatureEnabled(SYSCODES.JAMI_BRAND_CHECKOUT_ENABLED);

  return (
    <div className="space-y-8">
      <div className="border-b border-surface-border pb-4">
        <Link
          href="/brand/campaigns"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-copy-muted transition-colors hover:text-copy-primary"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to campaigns
        </Link>
      </div>

      <BrandCampaignDetail
        jamiCheckoutEnabled={jamiCheckoutEnabled}
        campaign={{
          ...detail,
          reviewedAt: detail.reviewedAt ? detail.reviewedAt.toISOString() : null,
          rightsConfirmedAt: detail.rightsConfirmedAt
            ? detail.rightsConfirmedAt.toISOString()
            : null,
          endsAt: detail.endsAt.toISOString(),
          createdAt: detail.createdAt.toISOString(),
        }}
      />
    </div>
  );
}

