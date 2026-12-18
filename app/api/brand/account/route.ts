import { NextResponse } from "next/server";
import { z } from "zod";
import { requireBrandApi } from "@/lib/brand/http";
import { prisma } from "@/lib/prisma";

const isValidLogo = (val: string) => {
  if (!val) return true;
  if (val.startsWith("data:image/")) {
    return val.length <= 2_800_000;
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const brandAccountUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Company name must be at least 2 characters.").max(120),
    website: z
      .string()
      .trim()
      .max(500)
      .refine((v) => !v || v.startsWith("https://"), "Website must start with https://.")
      .optional()
      .or(z.literal("")),
    logoUrl: z
      .string()
      .trim()
      .refine(isValidLogo, "Logo must be an HTTPS image URL or uploaded image (max 2MB).")
      .optional()
      .or(z.literal("")),
    industry: z.string().trim().min(2).max(60).optional().or(z.literal("")),
  })
  .strict();

export async function PATCH(request: Request) {
  const auth = await requireBrandApi();
  if (auth.response) return auth.response;

  const membership = await prisma.brandMembership.findFirst({
    where: { userId: auth.session.userId, role: { in: ["OWNER", "MEMBER"] } },
    select: { brandId: true, role: true },
  });

  if (!membership) {
    return NextResponse.json({ error: "Brand workspace not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = brandAccountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid workspace details." },
      { status: 400 },
    );
  }

  const updated = await prisma.brand.update({
    where: { id: membership.brandId },
    data: {
      name: parsed.data.name,
      website: parsed.data.website?.trim() || null,
      logoUrl: parsed.data.logoUrl?.trim() || null,
      industry: parsed.data.industry?.trim() || null,
    },
    select: {
      id: true,
      name: true,
      website: true,
      logoUrl: true,
      industry: true,
    },
  });

  return NextResponse.json({ brand: updated });
}

