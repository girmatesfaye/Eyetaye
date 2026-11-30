import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin/http";
import { prisma } from "@/lib/prisma";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (auth.response) return auth.response;

  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, isBanned: true },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }
  if (user.role === "ADMIN") {
    return NextResponse.json({ error: "Admin accounts cannot be banned." }, { status: 403 });
  }
  if (user.isBanned) {
    return NextResponse.json({ error: "User is already banned." }, { status: 409 });
  }

  // Ban user and reject all pending submissions in a single transaction
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id },
      data: { isBanned: true },
    });

    await tx.submission.updateMany({
      where: {
        userId: id,
        status: "PENDING_REVIEW",
      },
      data: {
        status: "REJECTED",
        rejectionReason: "Account banned for fraudulent activity.",
      },
    });
  });

  return NextResponse.json({ banned: true });
}
