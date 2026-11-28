import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { getCreatorProfile, updateCreatorProfile } from "@/lib/profile/service";
import { normalizeEthiopianPhone, profileUpdateSchema } from "@/lib/profile/validation";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  const profile = await getCreatorProfile(session.userId);
  if (!profile) return NextResponse.json({ error: "Creator profile not found." }, { status: 404 });

  return NextResponse.json({ profile }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (session.role !== "CREATOR") return NextResponse.json({ error: "Creator access required." }, { status: 403 });

  const parsed = profileUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const emptyUpdate = parsed.error.issues.some((issue) => issue.message === "Choose at least one profile setting to update.");
    return NextResponse.json({
      error: emptyUpdate ? "Choose at least one profile setting to update." : "Profile settings are invalid.",
    }, { status: 400 });
  }

  const normalizedPhone = normalizeEthiopianPhone(parsed.data.telebirrPhone);
  if (parsed.data.telebirrPhone !== undefined && normalizedPhone === undefined) {
    return NextResponse.json({
      error: "Enter a valid Ethiopian mobile number, such as +251912345678 or 0912345678.",
    }, { status: 400 });
  }

  const updated = await updateCreatorProfile(session.userId, {
    ...parsed.data,
    ...(parsed.data.telebirrPhone !== undefined ? { telebirrPhone: normalizedPhone } : {}),
  });

  return NextResponse.json({ profile: updated });
}