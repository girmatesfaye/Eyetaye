import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { hasActiveUnfundedAccess } from "@/lib/brand/unfunded-access";
import { BrandPartnerPassCard } from "@/components/brand/brand-partner-pass-card";

export const instant = false;

export default async function BrandAccountPage(props: {
  searchParams?: Promise<{ pass?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const resolvedSearchParams = props.searchParams ? await props.searchParams : {};
  const initialPassCode =
    typeof resolvedSearchParams.pass === "string" ? resolvedSearchParams.pass.trim().toUpperCase() : "";

  const [user, membership] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId }, select: { email: true, emailVerifiedAt: true } }),
    prisma.brandMembership.findFirst({ where: { userId: session.userId, role: { in: ["OWNER", "MEMBER"] } }, include: { brand: true } }),
  ]);

  if (!membership) redirect("/sign-in");

  const hasActiveAccess = hasActiveUnfundedAccess(membership.brand);

  return (
    <div className="space-y-6">
      <header className="border-b border-surface-border pb-6"><h1 className="text-3xl font-bold">Account</h1></header>
      <section className="rounded-2xl border border-surface-border bg-surface p-6"><dl className="grid gap-5 sm:grid-cols-2"><div><dt className="text-sm text-copy-muted">Workspace</dt><dd className="mt-1 font-semibold">{membership.brand.name}</dd></div><div><dt className="text-sm text-copy-muted">Account email</dt><dd className="mt-1 break-all font-semibold">{user?.email ?? "Not set"}</dd></div><div><dt className="text-sm text-copy-muted">Membership</dt><dd className="mt-1 font-semibold">{membership.role}</dd></div><div><dt className="text-sm text-copy-muted">Email status</dt><dd className="mt-1 font-semibold">{user?.emailVerifiedAt ? "Verified" : "Unverified"}</dd></div></dl></section>
      <BrandPartnerPassCard
        initialPassCode={initialPassCode}
        initialStatus={{
          unfundedCampaignCredits: membership.brand.unfundedCampaignCredits,
          unfundedAccessExpiresAt: membership.brand.unfundedAccessExpiresAt
            ? membership.brand.unfundedAccessExpiresAt.toISOString()
            : null,
          hasActiveAccess,
        }}
      />
    </div>
  );
}
