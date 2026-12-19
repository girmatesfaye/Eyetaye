import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { getBrandServiceFeePercent } from "@/lib/system-settings";
import { BrandCampaignForm } from "@/components/brand/brand-campaign-form";

export const instant = false;

export default async function NewBrandCampaignPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");
  const platformFeePercent = await getBrandServiceFeePercent();

  return (
    <div className="min-w-0 space-y-6">
      <header className="border-b border-surface-border pb-5 sm:pb-6">
        <Link
          href="/brand/campaigns"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-copy-secondary hover:text-copy-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to campaigns
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-copy-primary sm:text-3xl">
          Launch a campaign
        </h1>
        <p className="mt-1.5 text-sm text-copy-secondary">
          Set your creative direction, rules, and budget—your draft saves automatically as you go.
        </p>
      </header>

      <BrandCampaignForm
        mode="create"
        platformFeePercent={platformFeePercent}
        isFeeLocked={false}
      />
    </div>
  );
}

