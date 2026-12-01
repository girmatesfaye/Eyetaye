import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { getCreatorWalletSnapshot } from "@/lib/ledger/wallet";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (session.role !== "CREATOR") {
    return NextResponse.json({ error: "Creator access required." }, { status: 403 });
  }

  const snapshot = await getCreatorWalletSnapshot(session.userId);
  if (!snapshot) {
    return NextResponse.json({ error: "Creator account not found." }, { status: 404 });
  }

  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
