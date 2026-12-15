import { NextResponse } from "next/server";
import { runLiveSubmissionViewsSync } from "@/worker/jobs/live-views";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const updated = await runLiveSubmissionViewsSync();
  return NextResponse.json({ ok: true, updated });
}

