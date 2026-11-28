import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export const instant = false;

export default async function BrandWorkspacePage() {
  const session = await getSession();
  if (!session || session.role !== "BRAND") redirect("/sign-in");

  const membership = await prisma.brandMembership.findFirst({
    where: { userId: session.userId, role: { in: ["OWNER", "MEMBER"] } },
    include: { brand: true },
  });

  if (!membership) redirect("/sign-in");

  return (
    <main className="min-h-screen bg-base px-4 py-10 text-copy-primary md:px-10">
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-semibold uppercase tracking-wider text-brand">Brand workspace</p>
        <h1 className="mt-2 text-3xl font-bold">{membership.brand.name}</h1>
        <p className="mt-3 text-copy-secondary">Your workspace is ready. Campaign management is available after Feature 17.</p>
      </div>
    </main>
  );
}
