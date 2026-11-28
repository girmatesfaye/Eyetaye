import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { getQueue, type OAuthTokenRefreshPayload } from "@/lib/queue";

export async function POST() {
  const session = await getSession();

  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const payload: OAuthTokenRefreshPayload = {
    socialAccountId: "test-social-account",
  };

  const boss = await getQueue();
  const jobId = await boss.send("oauth-token-refresh", payload);

  return NextResponse.json({ jobId });
}
