import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/server";
import { getCreatorProfile, updateCreatorProfile } from "@/lib/profile/service";
import { profileUpdateSchema } from "@/lib/profile/validation";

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
    return NextResponse.json({
      error: parsed.error.issues[0]?.message ?? "Profile settings are invalid.",
    }, { status: 400 });
  }

  try {
    const updated = await updateCreatorProfile(session.userId, parsed.data);
    return NextResponse.json({ profile: updated });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json({ error: "That username is already taken." }, { status: 409 });
    }
    throw error;
  }
}