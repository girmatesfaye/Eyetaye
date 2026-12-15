import { NextResponse } from "next/server";
import { verifyCronAuth } from "@/lib/cron/auth";
import { runLiveSubmissionViewsSync } from "@/worker/jobs/live-views";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const authError = verifyCronAuth(request);
  if (authError) return authError;

  const updated = await runLiveSubmissionViewsSync();
  return NextResponse.json({ ok: true, updated });
}
