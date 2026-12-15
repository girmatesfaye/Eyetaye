import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { listBrandCreators } from "@/lib/brand/creators";
import { BrandCreatorsRoster } from "@/components/brand/brand-creators-roster";

export const instant = false;

export default async function BrandCreatorsPage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const initialData = await listBrandCreators(session.userId);

  return (
    <div className="space-y-8">
      <header className="border-b border-surface-border pb-6">
        <p className="text-xs font-medium uppercase tracking-wider text-copy-muted">
          Brand Workspace
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-copy-primary">
          Creators
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-copy-secondary">
          Creators who have submitted clips to your brand&apos;s campaigns, along with their verified participation and view performance.
        </p>
      </header>

      <BrandCreatorsRoster initialData={initialData} />
    </div>
  );
}

