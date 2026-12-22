import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";
import { BrandShell } from "@/components/layout/brand-shell";

export const instant = false;

export default async function BrandLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const membership = await prisma.brandMembership.findFirst({
    where: { userId: session.userId, role: { in: ["OWNER", "MEMBER"] } },
    include: { brand: true },
  });
  if (!membership) redirect("/onboarding/company");

  return (
    <BrandShell brandName={membership.brand.name} brandLogoUrl={membership.brand.logoUrl}>
      {children}
    </BrandShell>
  );
}
