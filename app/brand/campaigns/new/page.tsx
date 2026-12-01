import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth/server";
import { BrandCampaignForm } from "@/components/brand/brand-campaign-form";

export const instant = false;

export default async function NewBrandCampaignPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  return (
    <div className="space-y-6">
      <header className="border-b border-surface-border pb-6">
        <Link
          href="/brand/campaigns"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-copy-secondary hover:text-copy-primary"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to campaigns
        </Link>
        <h1 className="mt-3 text-3xl font-bold">New campaign draft</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-copy-secondary">
          Configure your campaign brief, targeting, ETB pricing, and rights confirmation. Save as a draft or submit immediately for admin review.
        </p>
      </header>

      <BrandCampaignForm mode="create" />
    </div>
  );
}

