import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { prisma } from "@/lib/prisma";

export async function DELETE() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!["CREATOR", "BRAND", "ADMIN"].includes(session.role)) {
    return NextResponse.json({ error: "Account access required." }, { status: 403 });
  }

  await prisma.user.update({
    where: { id: session.userId },
    data: {
      telegramChatId: null,
      telegramUsername: null,
      alertsEnabled: false,
    },
  });

  return NextResponse.json({ ok: true });
}
