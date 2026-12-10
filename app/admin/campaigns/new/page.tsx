import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandCampaignForm } from "@/components/brand/brand-campaign-form";
import { listAdminBrands } from "@/lib/admin/campaigns";
import { getBrandServiceFeePercent } from "@/lib/system-settings";

// Opt into request-time rendering for Next.js 16 Cache Components when reading SystemSetting.
export const instant = false;

export default async function NewAdminCampaignPage() {
  // Ensure dynamic request-time evaluation when reading runtime SystemSetting values.
  await connection();
  const [brands, platformFeePercent] = await Promise.all([
    listAdminBrands(),
    getBrandServiceFeePercent(),
  ]);

  return (
    <div className="space-y-6">
      <header className="border-b border-surface-border pb-6">
        <Link
          href="/admin/campaigns"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-copy-secondary hover:text-copy-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to campaigns
        </Link>
        <h1 className="mt-3 text-3xl font-bold">New campaign</h1>
      </header>

      {brands.length === 0 ? (
        <p className="rounded-2xl border border-surface-border bg-card p-6 text-sm text-copy-muted">
          No brand workspaces exist yet. Campaign creation becomes available after a brand is registered.
        </p>
      ) : (
        <BrandCampaignForm
          mode="create"
          adminBrands={brands}
          platformFeePercent={platformFeePercent}
          isFeeLocked={false}
          submitLabel="Create and submit"
        />
      )}
    </div>
  );
}

