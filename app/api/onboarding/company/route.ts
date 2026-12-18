import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/server";
import { sessionCookieOptions, signSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const isValidLogo = (val: string) => {
  if (!val) return true;
  if (val.startsWith("data:image/")) {
    return val.length <= 2_800_000; // ~2MB base64 limit
  }
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const companySchema = z.object({
  isAgency: z.boolean(),
  companyName: z.string().trim().min(2, "Company name is required.").max(120),
  website: z
    .string()
    .trim()
    .url("Please enter a valid website URL (including https://).")
    .optional()
    .or(z.literal("")),
  logoUrl: z
    .string()
    .trim()
    .refine(isValidLogo, "Please provide a valid logo URL or image file under 2MB.")
    .optional()
    .or(z.literal("")),
  industry: z.string().trim().min(2, "Please select an industry.").max(60),
  referralSource: z.string().trim().max(80).optional().or(z.literal("")),
  acceptedTerms: z.literal(true, { message: "You must agree to the Terms and Privacy Policy." }),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role === "ADMIN") {
    return NextResponse.json({ error: "Admin accounts cannot onboard as a brand." }, { status: 403 });
  }
  const currentUser = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { role: true, onboardingCompletedAt: true },
  });
  if (currentUser?.onboardingCompletedAt && currentUser.role !== "BRAND") {
    return NextResponse.json({ error: "Onboarding is already completed." }, { status: 409 });
  }

  try {
    const body = await request.json();
    const parsed = companySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please complete all required fields." },
        { status: 400 },
      );
    }

    const { isAgency, companyName, website, logoUrl, industry, referralSource } = parsed.data;

    await prisma.$transaction(async (tx) => {
      const existingMembership = await tx.brandMembership.findFirst({
        where: { userId: session.userId },
        select: { brandId: true },
      });

      if (existingMembership) {
        await tx.brand.update({
          where: { id: existingMembership.brandId },
          data: {
            name: companyName,
            website: website || null,
            isAgency,
            logoUrl: logoUrl || null,
            industry,
            referralSource: referralSource || null,
          },
        });
      } else {
        const brand = await tx.brand.create({
          data: {
            name: companyName,
            website: website || null,
            isAgency,
            logoUrl: logoUrl || null,
            industry,
            referralSource: referralSource || null,
          },
        });

        await tx.brandMembership.create({
          data: {
            brandId: brand.id,
            userId: session.userId,
            role: "OWNER",
          },
        });
      }

      await tx.user.update({
        where: { id: session.userId },
        data: {
          role: "BRAND",
          onboardingCompletedAt: new Date(),
        },
      });
    }, { maxWait: 10000, timeout: 15000 });

    const token = await signSession({
      userId: session.userId,
      role: "BRAND",
      twoFactorVerified: session.twoFactorVerified,
    });

    const response = NextResponse.json({ ok: true, next: "/brand" });
    response.cookies.set({ ...sessionCookieOptions(), value: token });
    return response;
  } catch (error) {
    console.error("Onboarding company error:", error);
    return NextResponse.json({ error: "Unable to save company details." }, { status: 500 });
  }
}

