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
        <h1 className="text-3xl font-bold tracking-tight text-copy-primary">
          Creators
        </h1>
      </header>

      <BrandCreatorsRoster initialData={initialData} />
    </div>
  );
}

