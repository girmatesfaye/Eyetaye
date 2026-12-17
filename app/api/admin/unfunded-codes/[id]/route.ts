import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

const updateUnfundedCodeSchema = z.object({
  isRevoked: z.boolean().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  maxRedemptions: z.number().int().min(1).max(1000).optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, updateUnfundedCodeSchema);
  if (!parsed.success) return parsed.response;

  const { id } = await context.params;
  const existing = await prisma.unfundedAccessCode.findUnique({
    where: { id },
    select: { id: true, usedCount: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Partner Pass code not found." }, { status: 404 });
  }

  if (
    parsed.data.maxRedemptions !== undefined &&
    parsed.data.maxRedemptions < existing.usedCount
  ) {
    return NextResponse.json(
      { error: "maxRedemptions cannot be less than usedCount." },
      { status: 400 },
    );
  }

  const updated = await prisma.unfundedAccessCode.update({
    where: { id },
    data: {
      ...(parsed.data.isRevoked !== undefined ? { isRevoked: parsed.data.isRevoked } : {}),
      ...(parsed.data.expiresAt !== undefined
        ? { expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null }
        : {}),
      ...(parsed.data.maxRedemptions !== undefined
        ? { maxRedemptions: parsed.data.maxRedemptions }
        : {}),
    },
    select: {
      id: true,
      code: true,
      creditsGranted: true,
      maxRedemptions: true,
      usedCount: true,
      expiresAt: true,
      brandId: true,
      brand: { select: { id: true, name: true } },
      isRevoked: true,
      createdByAdminId: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    code: {
      ...updated,
      expiresAt: updated.expiresAt?.toISOString() ?? null,
      createdAt: updated.createdAt.toISOString(),
    },
  });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { id } = await context.params;
  const existing = await prisma.unfundedAccessCode.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Partner Pass code not found." }, { status: 404 });
  }

  const revoked = await prisma.unfundedAccessCode.update({
    where: { id },
    data: { isRevoked: true },
    select: {
      id: true,
      code: true,
      creditsGranted: true,
      maxRedemptions: true,
      usedCount: true,
      expiresAt: true,
      brandId: true,
      brand: { select: { id: true, name: true } },
      isRevoked: true,
      createdByAdminId: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    code: {
      ...revoked,
      expiresAt: revoked.expiresAt?.toISOString() ?? null,
      createdAt: revoked.createdAt.toISOString(),
    },
  });
}
