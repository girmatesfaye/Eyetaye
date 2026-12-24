// Creator payout methods collection endpoint (list and create Telebirr, M-PESA, or Bank accounts).
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import {
  createPayoutMethodSchema,
  maskAccountNumber,
  normalizeBankAccount,
  normalizeEthiopianPhone,
} from "@/lib/ledger/payout-validation";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  const methods = await prisma.creatorPayoutMethod.findMany({
    where: { userId: session.userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      provider: true,
      accountName: true,
      accountNumber: true,
      bankCode: true,
      label: true,
      isDefault: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    {
      payoutMethods: methods.map((method) => ({
        id: method.id,
        provider: method.provider,
        accountName: method.accountName,
        maskedAccountNumber: maskAccountNumber(method.accountNumber),
        bankCode: method.bankCode,
        label: method.label,
        isDefault: method.isDefault,
        createdAt: method.createdAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createPayoutMethodSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid payout method details." },
      { status: 400 },
    );
  }

  const normalizedAccount =
    parsed.data.provider === "BANK"
      ? normalizeBankAccount(parsed.data.accountNumber)
      : normalizeEthiopianPhone(parsed.data.accountNumber);

  if (!normalizedAccount) {
    return NextResponse.json(
      { error: "Enter a valid phone or bank account number." },
      { status: 400 },
    );
  }

  const bankCode = parsed.data.provider === "BANK" ? parsed.data.bankCode?.trim() || null : null;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.creatorPayoutMethod.count({
        where: { userId: session.userId },
      });
      const shouldBeDefault = existingCount === 0 || Boolean(parsed.data.isDefault);

      if (shouldBeDefault) {
        await tx.creatorPayoutMethod.updateMany({
          where: { userId: session.userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.creatorPayoutMethod.create({
        data: {
          userId: session.userId,
          provider: parsed.data.provider,
          accountName: parsed.data.accountName,
          accountNumber: normalizedAccount,
          bankCode,
          label: parsed.data.label || null,
          isDefault: shouldBeDefault,
        },
        select: {
          id: true,
          provider: true,
          accountName: true,
          accountNumber: true,
          bankCode: true,
          label: true,
          isDefault: true,
          createdAt: true,
        },
      });
    });

    return NextResponse.json(
      {
        payoutMethod: {
          id: created.id,
          provider: created.provider,
          accountName: created.accountName,
          maskedAccountNumber: maskAccountNumber(created.accountNumber),
          bankCode: created.bankCode,
          label: created.label,
          isDefault: created.isDefault,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "This payout account is already saved." },
        { status: 409 },
      );
    }
    throw error;
  }
}

