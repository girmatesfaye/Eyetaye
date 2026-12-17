import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseJsonRequest, requireAdminApi } from "@/lib/admin/http";

const createUnfundedCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "Code may only contain letters, numbers, hyphens, and underscores.")
    .optional(),
  creditsGranted: z.number().int().min(1).max(100).default(1),
  maxRedemptions: z.number().int().min(1).max(1000).default(1),
  expiresAt: z.string().datetime().nullable().optional(),
  brandId: z.string().trim().min(1).nullable().optional(),
});

function generatePartnerPassCode(): string {
  return `PARTNER-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function GET() {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const rows = await prisma.unfundedAccessCode.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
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

  const codes = rows.map((row) => ({
    ...row,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  }));

  return NextResponse.json({ codes }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const parsed = await parseJsonRequest(request, createUnfundedCodeSchema);
  if (!parsed.success) return parsed.response;

  const normalizedCode = parsed.data.code
    ? parsed.data.code.trim().toUpperCase()
    : generatePartnerPassCode();

  if (parsed.data.brandId) {
    const brand = await prisma.brand.findUnique({
      where: { id: parsed.data.brandId },
      select: { id: true },
    });
    if (!brand) {
      return NextResponse.json({ error: "Target brand not found." }, { status: 404 });
    }
  }

  try {
    const created = await prisma.unfundedAccessCode.create({
      data: {
        code: normalizedCode,
        creditsGranted: parsed.data.creditsGranted,
        maxRedemptions: parsed.data.maxRedemptions,
        expiresAt: parsed.data.expiresAt ? new Date(parsed.data.expiresAt) : null,
        brandId: parsed.data.brandId ?? null,
        createdByAdminId: auth.session.userId,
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

    return NextResponse.json(
      {
        code: {
          ...created,
          expiresAt: created.expiresAt?.toISOString() ?? null,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Access code already exists." }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to create Partner Pass code." }, { status: 500 });
  }
}
