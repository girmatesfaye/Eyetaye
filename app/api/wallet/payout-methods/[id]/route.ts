// Individual creator payout method endpoint (update default/label and delete).
import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import {
  maskAccountNumber,
  updatePayoutMethodSchema,
} from "@/lib/ledger/payout-validation";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  const [{ id }, body] = await Promise.all([
    context.params,
    request.json().catch(() => null),
  ]);

  const parsed = updatePayoutMethodSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 },
    );
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.creatorPayoutMethod.findFirst({
      where: { id, userId: session.userId },
      select: { id: true },
    });
    if (!existing) return null;

    if (parsed.data.isDefault) {
      await tx.creatorPayoutMethod.updateMany({
        where: { userId: session.userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return tx.creatorPayoutMethod.update({
      where: { id },
      data: {
        ...(parsed.data.label !== undefined ? { label: parsed.data.label || null } : {}),
        ...(parsed.data.isDefault ? { isDefault: true } : {}),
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

  if (!updated) {
    return NextResponse.json({ error: "Payout method not found." }, { status: 404 });
  }

  return NextResponse.json(
    {
      payoutMethod: {
        id: updated.id,
        provider: updated.provider,
        accountName: updated.accountName,
        maskedAccountNumber: maskAccountNumber(updated.accountNumber),
        bankCode: updated.bankCode,
        label: updated.label,
        isDefault: updated.isDefault,
        createdAt: updated.createdAt.toISOString(),
      },
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  const { id } = await context.params;

  const deleted = await prisma.$transaction(async (tx) => {
    const existing = await tx.creatorPayoutMethod.findFirst({
      where: { id, userId: session.userId },
      select: { id: true, isDefault: true },
    });
    if (!existing) return false;

    await tx.creatorPayoutMethod.delete({ where: { id } });

    if (existing.isDefault) {
      const nextDefault = await tx.creatorPayoutMethod.findFirst({
        where: { userId: session.userId },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      if (nextDefault) {
        await tx.creatorPayoutMethod.update({
          where: { id: nextDefault.id },
          data: { isDefault: true },
        });
      }
    }

    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Payout method not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}

