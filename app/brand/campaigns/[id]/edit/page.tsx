import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import {
  BrandOperationError,
  getBrandCampaignDetail,
} from "@/lib/brand/campaigns";
import { BrandCampaignForm } from "@/components/brand/brand-campaign-form";
import { formFromBrandCampaign } from "@/lib/brand/campaign-form";

export const instant = false;

export default async function EditBrandCampaignPage(props: {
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

  if (!detail.canEdit) {
    redirect(`/brand/campaigns/${encodeURIComponent(id)}`);
  }

  const initial = formFromBrandCampaign({
    ...detail,
    depositVerified: detail.funding.depositVerified,
    endsAt: detail.endsAt.toISOString(),
    rightsConfirmedAt: detail.rightsConfirmedAt
      ? detail.rightsConfirmedAt.toISOString()
      : null,
  });

  return (
    <div className="space-y-6">
      <header className="border-b border-surface-border pb-6">
        <Link
          href={`/brand/campaigns/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-copy-secondary hover:text-copy-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to campaign
        </Link>
        <h1 className="mt-3 text-3xl font-bold">Edit campaign draft</h1>
        {detail.reviewNote ? (
          <p className="mt-2 rounded-xl border border-state-warning/40 bg-state-warning/10 px-3.5 py-2.5 text-sm text-state-warning">
            Reviewer note: {detail.reviewNote}
          </p>
        ) : null}
      </header>

      <BrandCampaignForm
        initial={initial}
        mode="edit"
        platformFeePercent={detail.platformFeePercent}
        isFeeLocked={detail.isFeeLocked}
        submitLabel={
          detail.stage === "CHANGES_REQUESTED"
            ? "Save & resubmit for review"
            : "Save & submit for review"
        }
      />
    </div>
  );
}

