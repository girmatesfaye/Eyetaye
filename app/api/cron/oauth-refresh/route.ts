import { NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron/auth";
import { prisma } from "@/lib/prisma";
import { runOAuthTokenRefresh } from "@/worker/jobs/oauth-refresh";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const refreshBefore = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const accounts = await prisma.socialAccount.findMany({
    where: {
      refreshTokenEnc: { not: null },
      OR: [
        { tokenExpiresAt: null },
        { tokenExpiresAt: { lte: refreshBefore } },
      ],
    },
    select: { id: true },
    take: 50,
  });

  let refreshed = 0;
  for (const account of accounts) {
    const ok = await runOAuthTokenRefresh(account.id);
    if (ok) refreshed += 1;
  }

  return NextResponse.json({ ok: true, refreshed });
}

