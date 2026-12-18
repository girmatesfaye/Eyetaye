import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import {
  BrandOperationError,
  getBrandCampaignDetail,
} from "@/lib/brand/campaigns";
import { BrandCampaignDetail } from "@/components/brand/brand-campaign-detail";
import { getBrandWalletBalance } from "@/lib/brand/refunds";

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

  const availableBrandCreditSantim = await getBrandWalletBalance(detail.brand.id);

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

      <Suspense fallback={null}>
        <BrandCampaignDetail
          availableBrandCreditSantim={availableBrandCreditSantim}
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
      </Suspense>
    </div>
  );
}

