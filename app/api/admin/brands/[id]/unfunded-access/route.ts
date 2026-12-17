import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

const updateUnfundedAccessSchema = z.object({
  creditsDelta: z.number().int().min(-1000).max(1000).optional(),
  credits: z.number().int().min(0).max(1000).optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  revoke: z.boolean().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, updateUnfundedAccessSchema);
  if (!parsed.success) return parsed.response;

  const { id } = await context.params;
  const existing = await prisma.brand.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      unfundedCampaignCredits: true,
      unfundedAccessExpiresAt: true,
    },
  });

  if (!existing) {
    return NextResponse.json({ error: "Brand not found." }, { status: 404 });
  }

  let nextCredits = existing.unfundedCampaignCredits;
  let nextExpiresAt = existing.unfundedAccessExpiresAt;

  if (parsed.data.revoke) {
    nextCredits = 0;
    nextExpiresAt = null;
  } else {
    if (parsed.data.credits !== undefined) {
      nextCredits = parsed.data.credits;
    } else if (parsed.data.creditsDelta !== undefined) {
      nextCredits = Math.max(0, existing.unfundedCampaignCredits + parsed.data.creditsDelta);
    }

    if (parsed.data.expiresAt !== undefined) {
      nextExpiresAt = parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null;
    }
  }

  const updated = await prisma.brand.update({
    where: { id },
    data: {
      unfundedCampaignCredits: nextCredits,
      unfundedAccessExpiresAt: nextExpiresAt,
    },
    select: {
      id: true,
      name: true,
      unfundedCampaignCredits: true,
      unfundedAccessExpiresAt: true,
    },
  });

  const now = new Date();
  const hasActiveAccess =
    updated.unfundedCampaignCredits > 0 &&
    (!updated.unfundedAccessExpiresAt || updated.unfundedAccessExpiresAt > now);

  return NextResponse.json({
    brand: {
      id: updated.id,
      name: updated.name,
      unfundedCampaignCredits: updated.unfundedCampaignCredits,
      unfundedAccessExpiresAt: updated.unfundedAccessExpiresAt?.toISOString() ?? null,
      hasActiveAccess,
    },
  });
}
