import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { hasActiveUnfundedAccess } from "@/lib/brand/unfunded-access";
import { BrandPartnerPassCard } from "@/components/brand/brand-partner-pass-card";
import { BrandAccountPanel } from "@/components/brand/brand-account-panel";
import { TelegramLinkCard } from "@/components/settings/telegram-link-card";
import { ThemeToggle } from "@/components/layout/navigation-controls";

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
    prisma.user.findUnique({
      where: { id: session.userId },
      select: { email: true, emailVerifiedAt: true, telegramChatId: true, telegramUsername: true },
    }),
    prisma.brandMembership.findFirst({ where: { userId: session.userId, role: { in: ["OWNER", "MEMBER"] } }, include: { brand: true } }),
  ]);

  if (!membership) redirect("/onboarding/company");

  const hasActiveAccess = hasActiveUnfundedAccess(membership.brand);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4 border-b border-surface-border pb-6">
        <h1 className="text-3xl font-bold">Account</h1>
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-medium text-copy-muted">Theme</span>
          <ThemeToggle />
        </div>
      </header>
      <BrandAccountPanel
        workspace={{
          name: membership.brand.name,
          website: membership.brand.website,
          logoUrl: membership.brand.logoUrl,
          industry: membership.brand.industry,
          membershipRole: membership.role,
        }}
        email={user?.email ?? null}
        emailVerified={Boolean(user?.emailVerifiedAt)}
      />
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
      <TelegramLinkCard
        title="Telegram Alerts (Optional)"
        description="We always email you important campaign balance updates. Optionally link Telegram for instant pings too."
        initialConnected={Boolean(user?.telegramChatId)}
        initialUsername={user?.telegramUsername ?? null}
        subtle
      />
    </div>
  );
}
